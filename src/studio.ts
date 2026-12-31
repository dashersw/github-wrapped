import { animate, ease, reveal, edges } from './motion.ts'
import { monthlyTotals } from './cards.ts'
import { checkDesign } from './artwork.ts'
import { resolveTheme, mix } from './themes.ts'
import { turn, seed } from './paint.ts'
import type { Palette, Theme } from './themes.ts'
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { zipSync } from 'fflate'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pipeline } from 'node:stream/promises'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkScoreFile, requireMusic } from './audio.ts'
import { reviewScore } from './accents.ts'
import { probe } from './combine.ts'
import { writeStoryboards } from './storyboard.ts'
import { endpointProblem, type Composition } from './composition.ts'

import type { SKRSContext2D as Context } from '@napi-rs/canvas'
import type { Card, Reel, Stats, Artwork, ArtworkFrame } from './types.ts'

type Sequence<T> = Iterable<T> | AsyncIterable<T>

export interface Output {
  posters: Sequence<Canvas>
  frames: Sequence<Buffer>
  music?: string
  checkMotion?: () => Promise<void | Composition[]>
  review?: (positions?: Composition[]) => Promise<Canvas>
  reviewOpening?: () => Promise<Canvas>
  reviewPrints?: () => AsyncIterable<Canvas>
}

async function video(pixels: Output['frames'], path: string, music?: string, series = false) {
  const args = [
    '-loglevel',
    'error',
    '-n',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    '1080x1920',
    '-r',
    '30',
    '-i',
    'pipe:0',
  ]

  if (music) {
    if (!series) {
      args.push('-stream_loop', '-1')
    }

    args.push(
      '-i',
      music,
      '-map',
      '0:v',
      '-map',
      '1:a:0',
      '-af',
      'atrim=duration=30,loudnorm=I=-15:TP=-1.6:LRA=10,aresample=48000,apad=whole_dur=30,afade=in:d=0.05,afade=out:st=29:d=1',
      '-c:a',
      'aac',
      '-b:a',
      '224k',
    )
  }

  args.push(
    '-map_metadata',
    '-1',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-t',
    '30',
    '-movflags',
    '+faststart',
    path,
  )
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] })
  const done = once(ff, 'close')

  const [[status]] = await Promise.all([done, pipeline(pixels, ff.stdin)])

  if (status !== 0) {
    throw new Error('FFmpeg encoding failed.')
  }

  const streams = probe(path)

  if (
    streams[0].nb_frames !== '900' ||
    streams.length !== 1 + Number(Boolean(music)) ||
    streams.some((s) => !(Math.abs(Number(s.duration) - 30) < 0.05))
  ) {
    throw new Error('Unexpected media duration or missing track.')
  }
}

// Review the entire personal series before the first write. The agent can fix
// the music and the frame numbers in one pass, without re-encoding good reels.
async function preflight(outputs: readonly Output[], cardsOnly: boolean, requireScores: boolean) {
  const problems: string[] = []
  const stages: Composition[][] = outputs.map(() => [])

  if (requireScores || (!cardsOnly && outputs.some((group) => group.checkMotion))) {
    try {
      requireMusic(
        outputs.map((group) => group.music),
        true,
        { optional: !requireScores, review: reviewScore },
      )
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }

  for (const [index, group] of outputs.entries()) {
    if (group.checkMotion) {
      console.log('Checking text and artwork in reel ' + (index + 1))

      try {
        stages[index] = (await group.checkMotion()) ?? []
      } catch (error) {
        problems.push(error instanceof Error ? error.message : String(error))
      }
    }
  }

  const repeated = endpointProblem(stages)

  if (repeated) {
    problems.push(repeated)
  }

  if (problems.length) {
    throw new Error(problems.join('\n'))
  }
}

export async function render(
  outputs: Sequence<Output>,
  out: string,
  cardsOnly = false,
  { requireScores = false } = {},
) {
  const files: Record<string, Buffer> = {}
  const overview = cardsOnly && Array.isArray(outputs) && outputs.every((film) => film.review)
  const series = Array.isArray(outputs) && outputs.every((film) => film.checkMotion)
  let i = 0
  let j = 0

  async function collect(group: Output) {
    for await (const card of group.posters) {
      const name = 'card-' + String(++i).padStart(2, '0') + '.png'

      files[name] = card.toBuffer('image/png')
      if (!series) {
        writeFileSync(join(out, name), files[name], { flag: 'wx' })
      }
    }
  }

  // Personal directors return arrays. Keep template generators lazy.
  if (Array.isArray(outputs)) {
    await preflight(outputs, cardsOnly, requireScores)
    if (series) {
      // Check every print before writing any file. Reuse the exact PNGs
      // needed for the ZIP so the artwork only runs once, even for video.
      const problems: string[] = []

      for (const group of outputs) {
        try {
          await collect(group)
        } catch (error) {
          problems.push(error instanceof Error ? error.message : String(error))
        }
      }

      if (problems.length) {
        throw new Error(problems.join('\n'))
      }

      for (const [name, data] of Object.entries(files)) {
        writeFileSync(join(out, name), data, { flag: 'wx' })
      }
    }

    if (overview) {
      await writeStoryboards(outputs, out)
    }
  }

  for await (const group of outputs) {
    const volume = String(++j).padStart(2, '0')

    if (!Array.isArray(outputs) && group.checkMotion) {
      await group.checkMotion()
    }

    if (!series) {
      await collect(group)
    }

    if (cardsOnly && !overview && group.review) {
      const sheet = await group.review()

      writeFileSync(join(out, 'review-' + volume + '.jpg'), sheet.toBuffer('image/jpeg', 90), {
        flag: 'wx',
      })
    }

    if (!cardsOnly) {
      const name = 'reel-' + volume + '.mp4'

      console.log(`Encoding ${name} ${group.music ? 'with' : 'without'} music`)
      const path = join(out, name)

      await video(group.frames, path, group.music, Boolean(group.checkMotion))

      if (group.checkMotion && group.music) {
        checkScoreFile(path, j)
      }
    }
  }

  if (i) {
    writeFileSync(join(out, 'cards.zip'), zipSync(files, { level: 0 }), { flag: 'wx' })
  } else if (cardsOnly) {
    throw new Error('No posters supplied for --cards-only.')
  }
}

export async function* templates(
  groups: Reel[],
  settings: { handle: string; theme?: Theme; artwork?: Artwork },
  data: Stats,
  year: number,
): AsyncGenerator<Output> {
  const total = groups.reduce((n, g) => n + g.cards.length, 0)
  let i = 0

  for (const group of groups) {
    const scenes: Scene[] = []

    for (const [k, spec] of group.cards.entries()) {
      const colors =
        group.theme === undefined
          ? resolveTheme(settings.theme, i)
          : resolveTheme(group.theme, group.theme === 'auto' ? i : k)
      const item = await scene(
        spec,
        i++,
        total,
        settings.handle,
        year,
        data.days,
        settings.artwork,
        colors,
      )

      scenes.push(item)
    }

    yield { posters: scenes.map((item) => item.poster), frames: frames(scenes), music: group.music }
  }
}

type Scene = Awaited<ReturnType<typeof scene>>

export function* frames(scenes: Scene[], duration = 900) {
  const frame = createCanvas(1080, 1920)
  const ctx = frame.getContext('2d')
  const span = duration / scenes.length
  const overlap = Math.min(18, span / 4)

  for (let i = 0; i < duration; i++) {
    const j = Math.floor((i * scenes.length) / duration)
    const current = scenes[j]
    const age = i - j * span
    const left = span - age
    const next = scenes[j + 1]
    const progress = (i + 1) / duration
    // Incoming scenes start under the wipe, then continue on the same timeline.
    const pre = j ? overlap : 0

    current.paint(ctx, (age + pre) / (span + pre), (age + pre) / 24, progress)
    if (left <= overlap) {
      const p = ease(1 - left / overlap)

      ctx.save()
      reveal(ctx, current.index, p)
      if (next) {
        next.paint(ctx, (overlap - left) / (span + overlap), (overlap - left) / 24, progress)
      } else {
        ctx.fillStyle = current.ink
        ctx.fillRect(0, 0, 1080, 1920)
      }

      ctx.restore()
    }

    yield frame.data()
  }
}

function lettering(
  text: string,
  size: number,
  color: string,
  width = 958,
  style: 'title' | 'lead' | 'detail' | 'meta' = 'title',
) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('Each card needs a title, line1 and line2.')
  }

  const layer = createCanvas(width + 16, Math.ceil(size * 1.28) + 16)
  const c = layer.getContext('2d')
  const face =
    style === 'meta' ? '"Wrapped",Menlo,monospace' : '"Wrapped","Helvetica Neue",Arial,sans-serif'
  const weight = { title: 900, lead: 700, detail: 500, meta: 700 }[style]
  const tracking = { title: -0.053, lead: -0.038, detail: -0.022, meta: 0 }[style]

  for (let n = size; n >= 20;) {
    c.font = weight + ' ' + n + 'px ' + face
    c.letterSpacing = n * tracking + 'px'
    const m = c.measureText(text)
    const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight

    if (w > width || m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > layer.height - 4) {
      if (n === 20) {
        break
      }

      n = Math.max(20, Math.min(n - 2, Math.floor((n * width) / w)))
      continue
    }

    c.fillStyle = color
    c.fillText(
      text,
      8 + m.actualBoundingBoxLeft,
      layer.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    )

    return { layer, width: w + 16 }
  }

  throw new Error('Shorten a card label or choose a more compact font.')
}

function stock({ paper, primary, ink }: Palette, artY: number) {
  const sheet = createCanvas(1080, 1920)
  const c = sheet.getContext('2d')
  const wash = c.createRadialGradient(473, artY + 285, 0, 473, artY + 285, 735)

  wash.addColorStop(0, mix(paper, primary, 0.2))
  wash.addColorStop(0.83, paper)
  wash.addColorStop(1, paper)
  c.fillStyle = wash
  c.fillRect(0, 0, 1080, 1920)
  // Subtle fixed grain stays still between video frames.
  const tile = createCanvas(137, 137)
  const grain = tile.getContext('2d')

  grain.fillStyle = ink

  for (let i = 0; i < 2300; i++) {
    grain.fillRect(seed(i) * 137, seed(i + 2300) * 137, 1.3, 1.3)
  }

  c.fillStyle = c.createPattern(tile, 'repeat')!
  c.globalAlpha = 0.05
  c.fillRect(0, 0, 1080, 1920)

  return sheet
}

const defaults = ['ribbon', 'globe', 'stack', 'bloom', 'prism', 'tides', 'fan', 'vortex'] as const

export async function scene(
  spec: Card,
  index: number,
  total: number,
  handle: string,
  year: number,
  days: number[],
  artwork: Artwork = {},
  fallback = resolveTheme('auto', index),
) {
  checkDesign(spec, artwork)
  const colors = Object.freeze({
    ...(spec.theme === undefined
      ? fallback
      : resolveTheme(spec.theme, spec.theme === 'auto' ? index : 0)),
  })
  const { paper: bg, ink, primary } = colors
  const draw = spec.art ? artwork[spec.art] : undefined
  const photo = spec.image ? await loadImage(readFileSync(spec.image)) : null
  const kind = spec.motion ?? defaults[index % defaults.length]
  const pad = (n: number) => String(n).padStart(2, '0')
  const header = lettering(handle, 42, ink, 385, 'lead')
  const stamp = lettering('GITHUB WRAPPED  /  ' + year, 32, ink, 471, 'meta')
  const footer = lettering(pad(index + 1) + ' / ' + pad(total), 31, ink, 192, 'meta')
  const title = lettering(spec.title, 179, ink)
  const lead = lettering(spec.line1, 83, ink, 952, 'lead')
  const detail = lettering(spec.line2, 51, ink, 952, 'detail')
  const layout = index % 3
  const [titleY, leadY, detailY, artY, align] = [
    [256, 1075, 1175, 681, 0],
    [889, 1061, 1165, 461, 0.5],
    [243, 408, 502, 889, 0],
  ][layout]
  const sheet = stock(colors, artY)
  const daily = Object.freeze([...days])
  const months = Object.freeze(monthlyTotals(days, year))

  function paint(c: Context, t: number, entry: number, progress: number) {
    const shift = (c.canvas.height - 1350) / 2

    c.save()
    c.drawImage(sheet, 0, shift - 285)
    c.translate(0, shift)
    c.save()
    c.translate(540, artY)
    c.beginPath()
    c.rect(-540, -320, 1080, 640)
    c.clip()
    c.beginPath()
    const frame: ArtworkFrame = { ctx: c, t, days: daily, months, colors }

    if (draw) {
      const result: unknown = draw(frame)

      if (result instanceof Promise) {
        throw new Error('Artwork must draw synchronously. Load assets at module scope.')
      }
    } else if (!photo || spec.motion) {
      animate(kind, frame)
    }

    c.restore()
    if (photo) {
      const scale =
        Math.min(926 / photo.width, 534 / photo.height) *
        (0.93 + 0.07 * ease(t)) *
        (0.8 + 0.2 * ease(entry))
      const w = photo.width * scale
      const h = photo.height * scale

      c.save()
      c.translate(540 + 16 * Math.sin(turn * t), artY + 8 * Math.cos(turn * t))
      c.rotate(0.027 * Math.sin(turn * t))
      c.shadowColor = '#160b0950'
      c.shadowBlur = 28
      c.shadowOffsetY = 14
      c.drawImage(photo, -w / 2, -h / 2, w, h)
      c.restore()
    }

    function place(
      item: ReturnType<typeof lettering>,
      y: number,
      alignment: number,
      delay: number,
    ) {
      const { layer, width } = item
      const k = ease((entry - delay) / (1 - delay))
      const x = 52 + (976 - width) * alignment

      c.save()
      c.beginPath()
      c.rect(0, y - layer.height / 2, 1080, layer.height)
      c.clip()
      c.drawImage(layer, x, y - layer.height / 2 + (1 - k) * layer.height)
      c.restore()
    }

    // Only animate numeric statistics, never numbers in product names.
    function count(
      field: 'title' | 'line1' | 'line2',
      label: ReturnType<typeof lettering>,
      size: number,
    ) {
      if (spec.metric !== field || !shift || entry >= 1.8) {
        return label
      }

      const text = spec[field].replace(/^[0-9,]+/, (digits) =>
        Math.round(Number(digits.replaceAll(',', '')) * ease(entry / 1.8)).toLocaleString('en-US'),
      )

      return lettering(
        text,
        size,
        ink,
        952,
        field === 'title' ? 'title' : field === 'line1' ? 'lead' : 'detail',
      )
    }

    place(count('title', title, 179), titleY, align, 0)
    place(count('line1', lead, 83), leadY, align, 0.14)
    place(count('line2', detail, 51), detailY, align, 0.29)
    c.drawImage(header.layer, 119, 76 - header.layer.height / 2)
    place(stamp, 76, 1, 0)
    place(footer, 1284, 1, 0)
    c.save()
    c.translate(84, 76)
    c.rotate((t * turn) / 5)
    c.fillStyle = ink

    for (let i = 0; i < 6; i++) {
      c.rotate(turn / 12)
      c.fillRect(-28, -4, 56, 8)
    }

    c.restore()
    c.fillStyle = mix(bg, ink, 0.25)
    c.fillRect(60, 1281, 728, 5)
    c.fillStyle = ink
    c.fillRect(60, 1281, 728 * progress, 5)
    c.fillStyle = primary
    c.beginPath()
    c.arc(60 + 728 * progress, 1284, 10, 0, turn)
    c.fill()
    if (shift) {
      edges(c, colors, t, index)
    }

    c.restore()
  }

  const poster = createCanvas(1080, 1350)

  paint(poster.getContext('2d'), 0.36, 2, (index + 1) / total)

  return { poster, paint, bg, index, ink, colors }
}
