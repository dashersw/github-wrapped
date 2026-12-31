import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { endpointProblem, type Composition, type Ink } from './composition.ts'
import { framingNotes } from './framing.ts'
import { outline, similarShots } from './similarity.ts'
import { crossing, exchange, picture, pictureArea, subjectChange } from './space.ts'
import type { Output } from './studio.ts'

export const samples = [0.06, 0.3, 0.57, 0.8, 0.97] as const
export const cellWidth = 148
export const cellHeight = 260
const landing = 3

const columns = 9
const rows = 8
const pad = (n: number) => String(n).padStart(2, '0')

// Two adjacent frames can tell a different story than the nearest samples
// in the regular storyboard. Add the cover and a moment of follow-through.
export async function openingStrip(
  cut: number,
  next: number,
  draw: (page: Canvas, frame: number) => Promise<void>,
) {
  const page = createCanvas(1080, 1920)
  const strip = createCanvas(4 * (198 + 6), 352)
  const ctx = strip.getContext('2d')
  const times = [0, cut - 1, cut, Math.min(next - 1, cut + 15)]

  ctx.imageSmoothingQuality = 'high'

  for (const [col, frame] of times.entries()) {
    await draw(page, frame)
    ctx.drawImage(page, col * 204 + 3, 0, 198, 352)
  }

  return strip
}

export async function* openings(films: readonly Pick<Output, 'reviewOpening'>[]) {
  const cuts = films.flatMap(({ reviewOpening }, i) =>
    reviewOpening ? [{ draw: reviewOpening, reel: i + 1 }] : [],
  )

  for (let first = 0; first < cuts.length; first += 4) {
    const rows = cuts.slice(first, first + 4)
    const wall = createCanvas(892, 60 + rows.length * 360)
    const ctx = wall.getContext('2d')

    ctx.fillStyle = '#1b1716'
    ctx.fillRect(0, 0, wall.width, wall.height)
    ctx.textAlign = 'center'
    ctx.font = 'bold 17px monospace'

    for (const [i, label] of ['COVER', 'OUT', 'IN', 'FOLLOW'].entries()) {
      ctx.fillStyle = i === 1 || i === 2 ? '#eafb66' : '#fff3d4'
      ctx.fillText(label, 168 + i * 204, 36)
    }

    for (const [i, { draw, reel }] of rows.entries()) {
      ctx.fillText(pad(reel), 32, 232 + i * 360)
      ctx.drawImage(await draw(), 66, 56 + i * 360)
    }

    yield { name: 'openings-' + pad(first / 4 + 1) + '.jpg', wall }
  }
}

// Put the same moment of every shot on one wall. Each row follows one
// volume in playback order, wrapping longer volumes without cropping them.
export function* overview(sheets: readonly Canvas[]) {
  const strips = sheets.flatMap((sheet, i) => {
    const count = sheet.height / cellHeight

    return Array.from({ length: Math.ceil(count / columns) }, (_, row) => ({
      sheet,
      volume: i + 1,
      offset: row * columns,
      length: Math.min(columns, count - row * columns),
    }))
  })

  for (let first = 0; first < strips.length; first += rows) {
    const page = strips.slice(first, first + rows)
    const width = Math.max(...page.map((s) => s.length)) * cellWidth + 64

    for (const [label, col] of [
      ['start', 0],
      ['landing', landing],
    ] as const) {
      const wall = createCanvas(width, page.length * cellHeight)
      const ctx = wall.getContext('2d')

      ctx.fillStyle = '#191916'
      ctx.fillRect(0, 0, width, wall.height)
      ctx.fillStyle = '#f6f1dc'
      ctx.font = 'bold 22px monospace'
      ctx.textAlign = 'center'

      for (const [r, { sheet, volume, offset, length }] of page.entries()) {
        const y = r * cellHeight

        ctx.fillText(pad(volume), 32, y + cellHeight / 2 + 8)

        for (let j = 0; j < length; j++) {
          ctx.drawImage(
            sheet,
            col * cellWidth,
            (offset + j) * cellHeight,
            cellWidth,
            cellHeight,
            64 + j * cellWidth,
            y,
            cellWidth,
            cellHeight,
          )
        }
      }

      yield { name: label + '-' + pad(first / rows + 1) + '.jpg', wall }
    }
  }
}

// Look at the actual 4:5 design without advancing the export iterator. Keep
// only small thumbnails so a long series doesn't retain every full canvas.
export async function* prints(films: readonly Pick<Output, 'reviewPrints'>[]) {
  const width = 176
  const height = 220
  const page: { reel: number; cards: Canvas[] }[] = []
  let number = 0

  function finish() {
    const count = Math.max(...page.map((line) => line.cards.length))
    const wall = createCanvas(64 + count * (width + 4), page.length * (height + 4))
    const ctx = wall.getContext('2d')

    ctx.fillStyle = '#191916'
    ctx.fillRect(0, 0, wall.width, wall.height)
    ctx.fillStyle = '#f6f1dc'
    ctx.font = 'bold 22px monospace'
    ctx.textAlign = 'center'

    for (const [row, { reel, cards }] of page.entries()) {
      const y = row * (height + 4) + 2

      ctx.fillText(pad(reel), 32, y + height / 2 + 8)

      for (const [col, card] of cards.entries()) {
        ctx.drawImage(card, 66 + col * (width + 4), y)
      }
    }

    page.length = 0

    return { name: 'print-' + pad(++number) + '.jpg', wall }
  }

  for (const [i, film] of films.entries()) {
    let cards: Canvas[] = []

    for await (const card of film.reviewPrints?.() ?? []) {
      if (cards.length === columns) {
        cards = []
      }

      if (!cards.length) {
        if (page.length === rows) {
          yield finish()
        }

        page.push({ reel: i + 1, cards })
      }

      const thumb = createCanvas(width, height)
      const ctx = thumb.getContext('2d')

      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(card, 0, 0, width, height)
      cards.push(thumb)
    }
  }

  if (page.length) {
    yield finish()
  }
}

// Compare story moments at the same scale. The final two panels trace the
// positions from the opposite pose, so slides through empty margins stand out.
export function studySpace(sheets: readonly Canvas[], stages: readonly Composition[][]) {
  const opening = 0
  const w = cellWidth - 4
  const h = cellHeight - 4
  const candidates = stages.flatMap((cues, i) => {
    const sheet = sheets[i]
    const first = sheet.height / cellHeight - cues.length

    return cues.flatMap(({ readings }, j) => {
      const start = readings?.[opening]
      const end = readings?.[landing]

      if (!start || !end) {
        return []
      }

      const y = (first + j) * cellHeight + 2
      const crop = (col: number) => picture(sheet, col * cellWidth + 2, y, w, h)
      const amount = exchange(crop(opening), crop(landing), start, end)

      return amount === undefined ? [] : [{ sheet, y, start, end, amount, reel: i + 1, cue: j + 1 }]
    })
  })

  if (!candidates.length) {
    return
  }

  // Keep the page small and include a point of comparison with the most
  // visible exchange. No per-shot score can tell whether a reveal makes sense.
  candidates.sort((a, b) => a.amount - b.amount)
  const quiet = candidates.filter(({ amount }) => amount < 0.08)
  const picks = new Map<number, (typeof candidates)[number]>()

  for (const entry of candidates) {
    if (!picks.has(entry.reel) && picks.size < 5) {
      picks.set(entry.reel, entry)
    }
  }

  const selected = [...picks.values()]
  const last = candidates[candidates.length - 1]

  if (!selected.includes(last)) {
    selected.push(last)
  }

  const left = 104
  const gap = 9
  const top = 94
  const pitch = cellWidth + gap
  const page = createCanvas(left + pitch * 5 + 10, top + selected.length * (cellHeight + gap) + 10)
  const c = page.getContext('2d')

  c.fillStyle = '#1c1b19'
  c.fillRect(0, 0, page.width, page.height)
  c.fillStyle = '#fcf1da'
  c.font = 'bold 22px sans-serif'
  c.fillText('What fills the space when the words move?', 20, 33)
  c.font = '14px monospace'
  c.textAlign = 'center'
  c.fillText('REEL/CUE', left / 2, 75)
  const labels = ['OPENING', 'ACTION', 'LANDING', 'NEW TEXT AREA', 'OLD TEXT AREA']

  for (const [col, title] of labels.entries()) {
    if (col === 3) {
      c.fillStyle = '#edff70'
    }

    c.fillText(title, left + col * pitch + cellWidth / 2, 75)
  }

  function trace(area: Ink, x: number, y: number) {
    const l = x + ((area.x - area.width / 2) * w) / 1080
    const t = y + ((area.y - area.height / 2) * h) / 1920
    const width = (area.width * w) / 1080
    const height = (area.height * h) / 1920

    c.lineWidth = 3
    c.strokeStyle = '#1c1b19'
    c.strokeRect(l, t, width, height)
    c.lineWidth = 1.5
    c.strokeStyle = '#edff70'
    c.strokeRect(l, t, width, height)
  }

  for (const [row, entry] of selected.entries()) {
    const y = top + row * (cellHeight + gap)

    c.font = 'bold 17px monospace'
    c.fillStyle = '#fcf1da'
    c.fillText(pad(entry.reel) + ' / ' + pad(entry.cue), left / 2, y + cellHeight / 2)

    for (const [col, index] of [opening, 2, landing, opening, landing].entries()) {
      const x = left + col * pitch

      c.drawImage(entry.sheet, index * cellWidth + 2, entry.y, w, h, x, y, w, h)
      if (col >= 3) {
        for (const area of col === 3 ? entry.end : entry.start) {
          trace(area, x, y)
        }
      }
    }
  }

  const count = stages.flat().length
  const frequent =
    count >= 8 && quiet.length * 2 >= count && new Set(quiet.map((q) => q.reel)).size > 1

  return {
    page,
    warning: frequent
      ? `In ${quiet.length} of ${count} story scenes the type appears to travel through empty space. Open space.jpg and inspect the outlines. Choose a close-up and a wider view where the subject and type actually trade space. Do not add a detour or background decoration to silence this hint.`
      : undefined,
  }
}

// Compare the quietest picture from each volume with and without its
// lettering. Only mask the review sheet. The film and poster stay intact.
export function* studyAction(sheets: readonly Canvas[], stages: readonly Composition[][]) {
  const w = cellWidth - 4
  const h = cellHeight - 4
  const picks = stages.flatMap((cues, i) => {
    const sheet = sheets[i]
    const first = sheet.height / cellHeight - cues.length
    const ctx = sheet.getContext('2d')
    const candidates = cues.flatMap(({ readings }, j) => {
      if (
        !readings ||
        readings.length <= landing ||
        readings.slice(0, landing + 1).some((r) => r.length < 2)
      ) {
        return []
      }

      const y = (first + j) * cellHeight + 2
      const crop = (col: number) => ctx.getImageData(col * cellWidth + 2, y, w, h).data
      let previous = crop(0)
      let change = 0

      for (let col = 1; col <= landing; col++) {
        const pixels = crop(col)
        const area = subjectChange(previous, pixels, w, h, [...readings[col - 1], ...readings[col]])

        if (area === undefined) {
          return []
        }

        change += area
        previous = pixels
      }

      return [{ sheet, y, readings, change, reel: i + 1, cue: j + 1 }]
    })

    return candidates.sort((a, b) => a.change - b.change).slice(0, 1)
  })

  const left = 104
  const top = 94
  const pitch = cellWidth + 9
  const headers = ['OPENING', 'TURN', 'ACTION', 'LANDING', 'WITH TYPE']

  for (let first = 0; first < picks.length; first += rows) {
    const panel = picks.slice(first, first + rows)
    const wall = createCanvas(
      left + pitch * headers.length + 10,
      top + panel.length * (cellHeight + 9) + 10,
    )
    const ctx = wall.getContext('2d')

    ctx.fillStyle = '#1c1b19'
    ctx.fillRect(0, 0, wall.width, wall.height)
    ctx.fillStyle = '#fcf1da'
    ctx.font = 'bold 22px sans-serif'
    ctx.fillText('What happens in each picture?', 20, 33)
    ctx.textAlign = 'center'
    ctx.font = '14px monospace'
    ctx.fillText('REEL/CUE', left / 2, 75)

    for (const [col, label] of headers.entries()) {
      ctx.fillStyle = col > landing ? '#edff70' : '#fcf1da'
      ctx.fillText(label, left + col * pitch + cellWidth / 2, 75)
    }

    for (const [row, { sheet, y, readings, reel, cue }] of panel.entries()) {
      const ty = top + row * (cellHeight + 9)

      ctx.fillStyle = '#fcf1da'
      ctx.font = 'bold 17px monospace'
      ctx.fillText(pad(reel) + ' / ' + pad(cue), left / 2, ty + cellHeight / 2)

      for (let col = 0; col <= landing + 1; col++) {
        const tx = left + col * pitch
        const src = Math.min(col, landing)

        ctx.drawImage(sheet, src * cellWidth + 2, y, w, h, tx, ty, w, h)
        if (col > landing) {
          continue
        }

        ctx.save()
        ctx.beginPath()
        ctx.rect(tx, ty, w, h)
        ctx.clip()
        ctx.fillStyle = '#272624'

        for (const area of readings[col]) {
          const x = tx + ((area.x - area.width / 2) * w) / 1080
          const y0 = ty + ((area.y - area.height / 2) * h) / 1920

          ctx.fillRect(x - 2, y0 - 2, (area.width * w) / 1080 + 4, (area.height * h) / 1920 + 4)
        }

        ctx.restore()
      }
    }

    yield { name: 'action-' + pad(first / rows + 1) + '.jpg', wall, panel }
  }
}

// Pair shots by their visible artwork across the action. Keep the words
// on the page so an editor can judge whether a repeated image has a point.
export function* studyPairs(sheets: readonly Canvas[], stages: readonly Composition[][]) {
  const w = cellWidth - 4
  const h = cellHeight - 4
  const candidates = stages.flatMap((cues, i) => {
    const sheet = sheets[i]
    const first = sheet.height / cellHeight - cues.length
    const ctx = sheet.getContext('2d')

    return cues.flatMap(({ readings }, j) => {
      if (
        !readings ||
        readings.length <= landing ||
        [1, 2, landing].some((col) => readings[col].length < 2)
      ) {
        return []
      }

      const y = (first + j) * cellHeight + 2
      const shapes = [1, 2, landing].map((col) => {
        const pixels = ctx.getImageData(col * cellWidth + 2, y, w, h).data

        return outline(pixels, w, h, readings[col])
      })

      return [{ sheet, y, shapes, reel: i + 1, cue: j + 1 }]
    })
  })

  const pairs = similarShots(candidates)
  const span = 94 + cellWidth * 3

  for (let first = 0; first < pairs.length; first += rows) {
    const panel = pairs.slice(first, first + rows)
    const wall = createCanvas(2 * span + 16, 94 + panel.length * cellHeight + 10)
    const ctx = wall.getContext('2d')

    ctx.fillStyle = '#1c1b19'
    ctx.fillRect(0, 0, wall.width, wall.height)
    ctx.fillStyle = '#fcf1da'
    ctx.font = 'bold 22px sans-serif'
    ctx.fillText('Does each story need the same picture?', 20, 33)
    ctx.textAlign = 'center'
    ctx.font = '14px monospace'

    for (const x of [0, span]) {
      ctx.fillStyle = '#fcf1da'
      ctx.fillText('REEL/CUE', x + 47, 75)

      for (const [j, label] of ['TURN', 'ACTION', 'LANDING'].entries()) {
        ctx.fillText(label, x + 94 + cellWidth * (j + 0.5), 75)
      }
    }

    ctx.fillStyle = '#edff70'
    ctx.font = 'bold 17px monospace'

    for (const [row, { left, right }] of panel.entries()) {
      const y = 94 + row * cellHeight

      for (const [i, shot] of [left, right].entries()) {
        const x = i * span

        ctx.fillText(pad(shot.reel) + ' / ' + pad(shot.cue), x + 47, y + cellHeight / 2)
        ctx.drawImage(
          shot.sheet,
          cellWidth,
          shot.y - 2,
          3 * cellWidth,
          cellHeight,
          x + 94,
          y,
          3 * cellWidth,
          cellHeight,
        )
      }
    }

    yield { name: 'pairs-' + pad(first / rows + 1) + '.jpg', wall, panel }
  }
}

// Compare at phone scale before rendering. Always show opening, action
// and landing. Prioritize a passing line over artwork, otherwise show the
// lightest picture from each chapter and the middle shot of the finale.
export async function* studyCraft(sheets: readonly Canvas[], stages: readonly Composition[][]) {
  const w = cellWidth - 4
  const h = cellHeight - 4
  const picks = stages.flatMap((cues, i) => {
    const sheet = sheets[i]
    const first = sheet.height / cellHeight - cues.length
    const frames = cues.length ? cues : [undefined]
    const shots = frames.map((cue, j) => {
      const row = cue ? first + j : Math.floor(first / 2)
      const y = row * cellHeight + 2
      const crop = (col: number) => picture(sheet, col * cellWidth + 2, y, w, h)
      const start = crop(0)
      const end = crop(samples.length - 1)
      const readings = cue?.readings ?? []
      const sweep = crossing(start, end, readings)
      const area = pictureArea(start, readings[0] ?? []) + pictureArea(end, readings.at(-1) ?? [])

      return { sheet, y, sweep, area, reel: i + 1, cue: cue ? j + 1 : 0 }
    })
    const sweeps = shots.filter(({ sweep }) => sweep)

    return sweeps.length ? sweeps : shots.sort((a, b) => a.area - b.area).slice(0, 1)
  })

  if (!picks.length) {
    return
  }

  const references = await Promise.all(
    ['blocking', 'sequences'].map((name) =>
      loadImage(new URL('../docs/' + name + '.jpg', import.meta.url)),
    ),
  )
  const gutter = 22
  const width = 3 * cellWidth
  const pitch = h + 50
  const labels = [
    ['SCALE', 'EMPHASIS', 'THE PAYOFF'],
    ['REVEAL', 'EYE PATH', 'DEPTH'],
  ]

  for (let first = 0; first < picks.length; first += 4) {
    const panel = picks.slice(first, first + 4)
    const wall = createCanvas(2 * width + 3 * gutter, 64 + panel.length * pitch)
    const ctx = wall.getContext('2d')

    ctx.fillStyle = '#1c1b19'
    ctx.fillRect(0, 0, wall.width, wall.height)
    ctx.fillStyle = '#fcf1da'
    ctx.font = 'bold 22px sans-serif'
    ctx.fillText('Where does your eye go?', gutter, 36)
    ctx.font = '15px sans-serif'
    ctx.fillText(
      'Compare the size of the subject, the fine detail and the turn.',
      2 * gutter + width,
      35,
    )
    ctx.imageSmoothingQuality = 'high'

    for (const [j, { sheet, y, sweep, reel, cue }] of panel.entries()) {
      const i = first + j
      const top = 94 + pitch * j
      const group = i % 2
      const row = cue ? Math.floor(i / 2) % 3 : 2
      const ref = references[group]
      const rw = ref.width / 3
      const rh = ref.height / 3
      const which = cue ? 'SHOT ' + pad(cue) : 'FIGURES'
      const action = sweep ? '    WATCH THE ' + sweep.role.toUpperCase() : ''

      ctx.font = 'bold 15px monospace'
      ctx.fillStyle = '#edff70'
      ctx.fillText('YOUR CUT    ' + pad(reel) + ' / ' + which + action, gutter, top - 12)
      ctx.fillStyle = '#fcf1da'
      ctx.fillText('DRAWING STUDY    ' + labels[group][row], 2 * gutter + width, top - 12)

      for (const [k, col] of [0, sweep?.closest ?? 2, samples.length - 1].entries()) {
        const x = gutter + k * cellWidth

        ctx.drawImage(sheet, col * cellWidth + 2, y, w, h, x, top, w, h)
        ctx.drawImage(
          ref,
          k * rw + 5,
          row * rh + 5,
          rw - 10,
          rh - 10,
          x + width + gutter,
          top,
          w,
          h,
        )
      }
    }

    yield { name: 'craft-' + pad(first / 4 + 1) + '.jpg', wall, panel }
  }
}

export async function writeStoryboards(
  films: readonly Pick<Output, 'review' | 'reviewPrints' | 'reviewOpening'>[],
  out: string,
  preview = false,
) {
  const sheets: Canvas[] = []
  const stages: Composition[][] = films.map(() => [])
  const write = (name: string, canvas: Canvas) =>
    writeFileSync(join(out, name), canvas.toBuffer('image/jpeg', 92), { flag: 'wx' })

  for (const [i, film] of films.entries()) {
    if (!film.review) {
      throw new Error('Supply a series director to preview the edit.')
    }

    const sheet = await film.review(preview ? stages[i] : undefined)

    sheets.push(sheet)
    write('review-' + pad(i + 1) + '.jpg', sheet)
  }

  for (const { name, wall } of overview(sheets)) {
    write(name, wall)
  }

  if (preview) {
    for await (const { name, wall } of openings(films)) {
      write(name, wall)
      console.log(
        `Read ${name} across the cut. Where did the eye land? Compare the covers down the page.`,
      )
    }

    for (const note of framingNotes(stages)) {
      console.warn('Storyboard suggestion. ' + note)
    }

    for await (const { name, wall, panel } of studyCraft(sheets, stages)) {
      write(name, wall)
      const spots = panel.filter((p) => p.sweep).map((p) => pad(p.reel) + '/' + pad(p.cue))

      console.log('Open ' + name + ' first. Compare the size, depth and purpose of the action.')
      if (spots.length) {
        console.warn(
          'Check ' +
            spots.join(', ') +
            ' in ' +
            name +
            '. Type appears to cross the subject. Scrub the crossing. Keep the operation in view.',
        )
      }
    }

    for await (const { name, wall } of prints(films)) {
      write(name, wall)
      console.log(`Open ${name}. Compare the poster compositions with the film at phone size.`)
    }
  }

  const study = preview && studySpace(sheets, stages)

  if (study) {
    write('space.jpg', study.page)
    if (study.warning) {
      console.warn('Storyboard suggestion. ' + study.warning)
    }
  }

  const repeated = endpointProblem(stages)

  for (const { name, wall } of studyAction(sheets, stages)) {
    write(name, wall)
    console.log(
      `Review ${name}. Follow the action with the lettering covered, then check the reveal on the right.`,
    )
  }

  for (const { name, wall, panel } of studyPairs(sheets, stages)) {
    write(name, wall)
    console.warn(
      `Open ${name} to review ${panel.length} ${panel.length === 1 ? 'pair' : 'pairs'} of similar scenes. Give unrelated products distinct actions.`,
    )
  }

  if (repeated) {
    console.warn('Storyboard warning. ' + repeated)
  }
}
