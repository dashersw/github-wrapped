import { createCanvas, type Canvas, type SKRSContext2D } from '@napi-rs/canvas'
import { describeComposition } from './composition.ts'

type Box = { x: number; y: number; width: number; height: number }

type Measure = () => Box | undefined

type Pixels = Uint8ClampedArray | Uint8Array

export type TrackText = (role: 'headline' | 'caption', draw: () => void) => void

const headline = Symbol('headline')
const caption = Symbol('caption')

type Key = string | typeof headline | typeof caption

// A visible fragment can be a misleading measurement. Compare the letter
// interiors to the same glyphs rendered in isolation. Keep the best pass of
// each line so a shadow behind solid type is never the deciding layer.
class Ink extends Map<Key, Box | undefined> {
  coverage = new Map<Key, Map<string, number>>()

  record(key: Key, text: string, ratio: number) {
    const lines = this.coverage.get(key) ?? new Map<string, number>()

    lines.set(text, Math.max(ratio, lines.get(text) ?? 0))
    this.coverage.set(key, lines)
  }
}

function glyphMask(ctx: SKRSContext2D) {
  let mask: SKRSContext2D | undefined

  return (
    text: string,
    x: number,
    y: number,
    limit: number | undefined,
    left: number,
    top: number,
    w: number,
    h: number,
  ) => {
    mask ??= createCanvas(ctx.canvas.width, ctx.canvas.height).getContext('2d')
    const { a, b, c, d, e, f } = ctx.getTransform()

    mask.resetTransform()
    mask.clearRect(0, 0, w, h)
    mask.setTransform(a, b, c, d, e - left, f - top)
    mask.font = ctx.font
    // Canvas may report default spacing as an empty string. Assigning that
    // value is ignored and would reuse the previous line's tracking.
    mask.letterSpacing = ctx.letterSpacing || '0px'
    mask.wordSpacing = ctx.wordSpacing || '0px'
    mask.direction = ctx.direction
    mask.textAlign = ctx.textAlign
    mask.textBaseline = ctx.textBaseline
    mask.fillText(text, x, y, limit)

    return mask.getImageData(0, 0, w, h).data
  }
}

type Stencil = { pixels: Pixels; report: (interior: number, outline: number) => void }

// Limit pixel readback to the transformed ink, including centered or rotated copy.
function bounds(ctx: SKRSContext2D, text: string, x: number, y: number): Box {
  const m = ctx.measureText(text)
  const { a, b, c, d, e, f } = ctx.getTransform()
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent

  x += w / 2 - m.actualBoundingBoxLeft
  y += h / 2 - m.actualBoundingBoxAscent

  return {
    x: a * x + c * y + e,
    y: b * x + d * y + f,
    width: Math.abs(a * w) + Math.abs(c * h),
    height: Math.abs(b * w) + Math.abs(d * h),
  }
}

function contrast(a: Pixels, b: Pixels, i: number, j = i) {
  return Math.max(
    Math.abs(a[i] - b[j]),
    Math.abs(a[i + 1] - b[j + 1]),
    Math.abs(a[i + 2] - b[j + 2]),
    Math.abs(a[i + 3] - b[j + 3]),
  )
}

function visibleInk(
  w: number,
  h: number,
  before: Pixels,
  after: Pixels,
  final: Pixels,
  stencil?: Stencil,
): Box | undefined {
  // Thin strokes need close samples. Bound the work for a whole-screen layer.
  const step = Math.max(2, Math.floor(Math.sqrt((w * h) / 30000)))
  let ink = 0
  let visible = 0
  let interiors = 0
  let legible = 0
  let edges = 0
  let surviving = 0
  const above = new Uint8Array(w)
  let x0 = w
  let x1 = 0
  let y0 = h
  let y1 = 0

  // A panel the same color as the letters preserves their pixels but erases
  // their outlines. Check contrast across the original boundaries as well.
  function edge(i: number, j: number) {
    const difference = contrast(after, after, i, j)

    if (difference >= 56) {
      edges++
      if (contrast(final, final, i, j) >= difference / 2) {
        surviving++
      }
    }
  }

  for (let y = 0; y < h; y += step) {
    let left = 0

    for (let x = 0; x < w; x += step) {
      const i = 4 * (y * w + x)
      const change = contrast(after, before, i)
      const painted = change >= 56 ? 1 : 0

      const stays = painted && contrast(after, final, i) < change / 2

      if (stencil && stencil.pixels[i + 3] >= 190) {
        interiors++
        if (stays) {
          legible++
        }
      }

      if (x && painted !== left) {
        edge(i, i - step * 4)
      }

      if (y && painted !== above[x]) {
        edge(i, i - w * step * 4)
      }

      above[x] = left = painted

      if (!painted) {
        continue
      }

      ink++
      if (stays) {
        visible++
      }

      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }

  if (interiors >= 45) {
    stencil?.report(legible / interiors, edges >= 80 ? surviving / edges : 1)
  }

  // Very thin marks may give us too few boundaries for an independent test.
  if (edges >= 8 && surviving < edges * 0.6) {
    return
  }

  // Ignore noise and nearly invisible ink. Most letters must survive later draws.
  if (ink >= 8 && y1 - y0 >= 16 && visible >= ink * 0.6) {
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: x1 - x0, height: y1 - y0 }
  }
}

function textBlock(lines: Measure[]): Box | undefined {
  let left = Infinity
  let right = -Infinity
  let top = Infinity
  let bottom = -Infinity

  for (const measure of lines) {
    const box = measure()

    if (box) {
      left = Math.min(left, box.x - box.width / 2)
      right = Math.max(right, box.x + box.width / 2)
      top = Math.min(top, box.y - box.height / 2)
      bottom = Math.max(bottom, box.y + box.height / 2)
    }
  }

  if (right > left) {
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      width: right - left,
      height: bottom - top,
    }
  }
}

// Read the actual ink. A position callback alone cannot distinguish a moving
// title from one that fades out, switches places while hidden, then fades in.
export function observeText(canvas: Canvas, onVisible?: (text: string) => void, print = false) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const mask = glyphMask(ctx)
  let marks = new Ink()
  const checks: (() => void)[] = []
  let group: { key: Key; lines: Measure[] } | undefined

  function observe(key: Key, measure: Measure) {
    // Keep an explicit but invisible role from falling back to other moving type.
    if (!marks.has(key)) {
      marks.set(key, undefined)
    }

    checks.push(() => {
      const box = measure()
      const previous = marks.get(key)

      if (
        box &&
        box.y >= height * 0.09 &&
        box.y <= height * 0.91 &&
        (!previous || previous.height < box.height)
      ) {
        marks.set(key, box)
      }
    })
  }

  function lettering(
    area: Box,
    draw: () => void,
    text: string,
    glyphs?: (left: number, top: number, w: number, h: number) => Stencil,
  ): Measure {
    if (![area.x, area.y, area.width, area.height].every(Number.isFinite)) {
      throw new Error('Invalid text bounds. Check font metrics and the canvas transform.')
    }

    const left = Math.max(0, Math.floor(area.x - area.width / 2) - 3)
    const top = Math.max(0, Math.floor(area.y - area.height / 2) - 3)
    const w = Math.min(width, Math.ceil(area.x + area.width / 2) + 3) - left
    const h = Math.min(height, Math.ceil(area.y + area.height / 2) + 3) - top

    // Small chrome at the edges must never earn motion credit.
    if (
      w < 4 ||
      h < 20 ||
      (!print && (area.y < height * 0.09 || area.y > height * 0.91)) ||
      ctx.globalAlpha < 0.55
    ) {
      draw()

      return () => undefined
    }

    const read = () => ctx.getImageData(left, top, w, h).data
    const stencil =
      h >= 32 && w >= 60 && ctx.globalAlpha >= 0.8 ? glyphs?.(left, top, w, h) : undefined
    const before = read()

    draw()

    const after = read()

    return () => {
      const box = visibleInk(w, h, before, after, read(), stencil)

      if (box) {
        box.x += left
        box.y += top
        onVisible?.(text)
      }

      return box
    }
  }

  // This canvas belongs exclusively to the check. Never patch the prototype
  // or the context supplied to the actual encoder.
  for (const method of ['fillText', 'strokeText'] as const) {
    const original = ctx[method].bind(ctx)

    ctx[method] = (text, x, y, maxWidth) => {
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        (maxWidth !== undefined && !Number.isFinite(maxWidth))
      ) {
        throw new Error('Invalid text geometry. Supply finite numeric coordinates and width.')
      }

      const draw = () => original(text, x, y, maxWidth)

      if (!String(text).trim()) {
        draw()

        return
      }

      const content = String(text).trim().normalize('NFC')
      const key = group?.key ?? content
      const area = bounds(ctx, text, x, y)
      const glyphs =
        method === 'fillText'
          ? (left: number, top: number, w: number, h: number): Stencil => ({
              pixels: mask(String(text), x, y, maxWidth, left, top, w, h),
              report: (interior, outline) => {
                if (!print) {
                  marks.record(key, content, interior)

                  return
                }

                // A fixed folio takes up more of a 4:5 print. It can shave
                // off a baseline while preserving every same-color interior.
                const margin = Math.min(
                  area.y / height,
                  1 - area.y / height,
                  area.x / width,
                  1 - area.x / width,
                )
                const onPage = area.x >= 0 && area.x <= width && area.y >= 0 && area.y <= height

                if (margin < 0.15 && w * h >= 12000 && (onPage || typeof key !== 'string')) {
                  marks.record(key, content, Math.min(interior, outline))
                }
              },
            })
          : undefined
      const measure = lettering(area, draw, String(text), glyphs)

      if (group) {
        group.lines.push(measure)
      } else {
        observe(key, measure)
      }
    }
  }

  const trackText: TrackText = (role, draw) => {
    if (group) {
      throw new Error('Draw headline and caption in separate trackText calls.')
    }

    const lines: Measure[] = []
    const key = role === 'headline' ? headline : caption
    const before = canvas.data()

    group = { key, lines }
    try {
      const result: unknown = draw()

      if (result instanceof Promise) {
        throw new Error('Draw tracked text synchronously. Load assets before trackText.')
      }
    } finally {
      group = undefined
    }

    // Measure glyphs independently of any backing strip drawn by a label
    // helper. Only custom paths and images need the entire draw operation.
    if (lines.length) {
      observe(key, () => textBlock(lines))
    } else {
      const after = canvas.data()

      observe(key, () => visibleInk(width, height, before, after, canvas.data()))
    }
  }

  return {
    trackText,
    finish() {
      for (const check of checks) {
        check()
      }

      checks.length = 0
      const frame = marks

      marks = new Ink()

      return frame
    },
  }
}

export function printProblems(marks: Ink, location: string) {
  const problems: string[] = []

  for (const [key, lines] of marks.coverage) {
    if ([...lines.values()].some((ratio) => ratio < 0.965)) {
      const role = key === headline ? 'headline' : key === caption ? 'caption' : 'lettering'

      problems.push(
        location +
          ' has covered ' +
          role +
          ' near the edge. Check the header, footer and side margins at full print size.',
      )
    }
  }

  return [...new Set(problems)]
}

type Sample = Box & { frame: number }

const minimumTravel = 54

function distance(a: Box, b: Box) {
  return Math.max(
    Math.abs(a.x - b.x),
    Math.abs(a.y - b.y),
    Math.abs(a.width - b.width) / 2,
    Math.abs(a.height - b.height) / 2,
  )
}

// Measure the largest detour through a single visible pose. Summing successive
// pixel deltas would penalize long holds, font hinting and subpixel jitter.
function returnTrip(line: Sample[]) {
  const first = line[0]
  const last = line[line.length - 1]
  const net = distance(first, last)
  let longest = 0
  let turn = first.frame

  for (const pose of line) {
    const via = distance(first, pose) + distance(pose, last)

    if (via > longest) {
      longest = via
      turn = pose.frame
    }
  }

  // Allow arcs and overshoot. A fourfold detour spends most of its
  // movement undoing an earlier move, even if it crosses the original mark.
  if (longest >= minimumTravel && longest >= 4 * net) {
    return { net, turn }
  }
}

export class ShotMotion {
  private lines = new Map<Key, Sample[]>()
  private occluded = new Map<Sample[], number[]>()
  private count = 0
  private start = 0

  add(frame: number, marks: ReadonlyMap<Key, Box | undefined>) {
    if (!this.count) {
      this.start = frame
    }

    this.count++

    for (const [key, box] of marks) {
      const line = this.lines.get(key) ?? []

      if (box) {
        line.push({ ...box, frame })
      }

      this.lines.set(key, line)

      const readings = marks instanceof Ink ? marks.coverage.get(key) : undefined

      if (readings && [...readings.values()].some((ratio) => ratio < 0.65)) {
        const lost = this.occluded.get(line) ?? []

        lost.push(frame)
        this.occluded.set(line, lost)
      }
    }
  }

  private roles(product?: string, margin = 0) {
    const count = this.count - 2 * margin
    const from = this.start + margin
    const body = (line: Sample[]) => line.filter((p) => p.frame >= from && p.frame < from + count)
    // A long disappearance may leave few visible samples but still span the shot.
    const spansShot = (line: Sample[]) =>
      line.length > 1 && line[line.length - 1].frame - line[0].frame >= count * 0.65
    const candidates = [...this.lines]
      .map(([key, line]) => ({ key, line, core: body(line) }))
      .filter(({ core }) => core.length >= count * 0.35 || spansShot(core))
      .map(({ key, line, core }) => ({
        key,
        line,
        persistent: core.length >= count * 0.65 || spansShot(core),
        prominence: core.reduce((sum, box) => sum + box.height * Math.sqrt(box.width), 0),
      }))
      .sort((a, b) => b.prominence - a.prominence)
    const lead =
      this.lines.get(headline) ??
      this.lines.get(product?.normalize('NFC') ?? '') ??
      candidates.find((c) => c.key !== caption)?.line
    const support =
      this.lines.get(caption) ?? candidates.find((c) => c.line !== lead && c.persistent)?.line

    return {
      count,
      from,
      body,
      lead,
      support,
      composition: describeComposition(body(lead ?? []), body(support ?? [])),
    }
  }

  private loss(line: Sample[] | undefined, consecutive: number) {
    const lost = line && this.occluded.get(line)

    return lost?.find((f, i) => lost[i + consecutive - 1] === f + consecutive - 1)
  }

  preview(product?: string, warn?: (role: 'headline' | 'caption', sample: number) => void) {
    const { lead, support, composition } = this.roles(product)

    if (warn) {
      for (const [role, line] of [
        ['headline', lead],
        ['caption', support],
      ] as const) {
        const column = this.loss(line, 1)

        if (column !== undefined) {
          warn(role, column)
        }
      }
    }

    // Keep caption and title bounds together so a handoff between the two
    // doesn't look like a picture moving into the old text position.
    const reading = (frame: number) =>
      [lead, support].flatMap((line) => line?.filter((p) => p.frame === frame) ?? [])

    return {
      ...composition,
      readings: Array.from({ length: this.count }, (_, i) => reading(this.start + i)),
    }
  }

  check(location: string, product?: string, margin = 0) {
    const { count, from, body, lead, support, composition } = this.roles(product, margin)

    if (!lead?.length) {
      throw new Error(
        location + ': no visible story text to check. Use trackText for custom lettering.',
      )
    }

    const titleReturn = checkPath(lead, location + ' headline', from, count)
    const copyReturn = support && checkPath(support, location + ' caption', from, count)

    if (titleReturn && copyReturn) {
      throw new Error(
        `${location} headline and caption both return to nearly the same layout. ` +
          `Inspect frames ${titleReturn.turn} and ${copyReturn.turn}. ` +
          'Let the reveal change the layout and hold that result.',
      )
    }

    // Allow an occasional accent if both lines reach new reading positions.
    if (titleReturn && (!support || titleReturn.net < minimumTravel)) {
      throw new Error(returnMessage(location + ' headline', titleReturn.turn))
    }

    if (copyReturn && copyReturn.net < minimumTravel) {
      throw new Error(returnMessage(location + ' caption', copyReturn.turn))
    }

    for (const [role, line] of [
      ['headline', lead],
      ['caption', support],
    ] as const) {
      // A few samples can catch a passing highlight. Check sustained losses.
      const frame = this.loss(line, 4)

      if (frame !== undefined) {
        throw new Error(
          location +
            ' ' +
            role +
            ' loses much of a line at frame ' +
            frame +
            '. Check ink against the background and layers painted over the letters.',
        )
      }
    }

    const xs = body(lead).map((p) => p.x)
    const ys = body(lead).map((p) => p.y)

    // Count the same staging even when the direction or the cue label changes.
    return {
      composition,
      titleReturn: Boolean(titleReturn),
      copyReturn: Boolean(copyReturn),
      pair: support ? pairedMotion(lead, support, this.start, this.count) : undefined,
      verticalSwap:
        Math.max(...xs) - Math.min(...xs) < 160 && Math.min(...ys) < 810 && Math.max(...ys) > 1110,
    }
  }
}

function returnMessage(location: string, turn: number) {
  return (
    location +
    ' returns toward its starting pose after frame ' +
    turn +
    '. Move it to make room for the subject and hold the new reading position.'
  )
}

// Distances are in the director's 1080 × 1920 screen coordinates. A hold is
// fine. A gap followed by a new pose or a cut between two poses is not travel.
function checkPath(line: Sample[], location: string, from: number, count: number) {
  let extent = 0
  let step = 0
  const body: Sample[] = []

  for (const [i, sample] of line.entries()) {
    const prior = line[i - 1]

    if (prior) {
      const delta = distance(prior, sample)

      if (sample.frame !== prior.frame + 1) {
        const problem =
          delta > 12 ? ' disappears and returns elsewhere' : ' needs continuous visible movement'

        throw new Error(
          location +
            problem +
            ' near frame ' +
            sample.frame +
            '. Keep the letters visible throughout the move.',
        )
      }

      if (delta > 160) {
        throw new Error(
          location +
            ' needs continuous visible movement. Check the jump at frame ' +
            sample.frame +
            '.',
        )
      }
    }

    // Entrance and exit frames count for continuity, never for earning travel.
    if (sample.frame >= from && sample.frame < from + count) {
      if (body.length) {
        step = Math.max(step, distance(prior, sample))
        extent = Math.max(extent, distance(body[0], sample))
      }

      body.push(sample)
    }
  }

  if (body.length < count * 0.35 || extent < minimumTravel || step >= extent * 0.5) {
    throw new Error(
      location + ' needs continuous visible movement. Show intermediate positions during the shot.',
    )
  }

  // Keep the tighter return. An exit can hide a reset in the body, or
  // complete a reset that only started during the body.
  const inner = returnTrip(body)
  const full = returnTrip(line)

  return inner && (!full || inner.net < full.net) ? inner : full
}

// Compare progress, independent of the direction, size or duration of a move.
// Only adjacent, visible samples reach this point. Ignore scale-only moves.
function pairedMotion(lead: Sample[], support: Sample[], start: number, count: number) {
  function sample(line: Sample[]) {
    return Array.from({ length: 17 }, (_, i) => {
      const index = start + Math.round((count - 1) * (0.1 + i * 0.05)) - line[0].frame

      return line[Math.min(line.length - 1, Math.max(0, index))]
    })
  }

  function progress(points: Sample[]) {
    const distances = points.map((p) => Math.hypot(p.x - points[0].x, p.y - points[0].y))
    const extent = Math.max(...distances)

    return extent >= 70 ? distances.map((d) => d / extent) : undefined
  }

  const title = sample(lead)
  const copy = sample(support)
  const dx = title.map((p, i) => copy[i].x - p.x)
  const dy = title.map((p, i) => copy[i].y - p.y)
  const range = (values: number[]) => Math.max(...values) - Math.min(...values)
  const travel = (points: Sample[]) => {
    const last = points[points.length - 1]

    return [last.x - points[0].x, last.y - points[0].y]
  }

  const [tx, ty] = travel(title)
  const [cx, cy] = travel(copy)
  const together = tx * cx + ty * cy > 0.7 * Math.hypot(tx, ty) * Math.hypot(cx, cy)
  // Identify repeated staging, including a mirror image. A headline can
  // change size in place. There is no requirement to move it sideways.
  const scale = (points: Sample[]) => {
    const area = ({ width, height }: Sample) => width * height
    const ratio = area(points[points.length - 1]) / area(points[0])

    return ratio > 1.15 ? 1 : ratio < 1 / 1.15 ? -1 : 0
  }

  const centered = [...title, ...copy].every((p) => Math.abs(p.x - 540) < 108)
  const guides = [title, copy].flatMap((points) =>
    [points[0], points[points.length - 1]].map((p) => Math.abs(p.x - 540)),
  )

  // A short, nearly constant title-to-caption offset makes two moving
  // lines look like one rigid card, even when the card changes direction.
  return {
    stacked:
      together &&
      dy.every((d, i) => Math.hypot(dx[i], d) < 360) &&
      range(dx) < 210 &&
      range(dy) < 125,
    title: progress(title),
    copy: progress(copy),
    staging: centered ? { guides, lead: scale(title), support: scale(copy) } : undefined,
  }
}

export function checkRhythm(shots: ReturnType<ShotMotion['check']>[], reel: number) {
  if (shots.length < 4) {
    return
  }

  const limit = shots.length * 0.75

  if (
    shots.filter((s) => s.titleReturn).length >= limit ||
    shots.filter((s) => s.copyReturn).length >= limit
  ) {
    throw new Error(
      'Reel ' +
        reel +
        ' repeatedly sends text out and back. Stage a lasting change around each reveal.',
    )
  }

  if (shots.filter((s) => s.verticalSwap).length >= limit) {
    throw new Error(
      'Reel ' + reel + ' repeats the same top/bottom text swap. Vary the paths and staging.',
    )
  }

  const alike = (a: number[], b: number[]) =>
    a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length <= 0.04 ** 2

  for (const { pair } of shots) {
    const title = pair?.title
    const copy = pair?.copy

    if (!title || !copy) {
      continue
    }

    const matches = shots.filter(
      ({ pair: other }) =>
        other?.title && other.copy && alike(title, other.title) && alike(copy, other.copy),
    )

    if (matches.length >= limit) {
      throw new Error(
        'Reel ' +
          reel +
          ' repeats the same headline and caption timing. Vary the holds, accents and handoffs.',
      )
    }
  }

  if (shots.filter((s) => s.pair?.stacked).length >= limit) {
    throw new Error(
      'Reel ' +
        reel +
        ' keeps the headline and caption stacked as one moving block. Give them independent paths.',
    )
  }

  for (const { pair } of shots) {
    const pose = pair?.staging

    if (!pose || (!pose.lead && !pose.support)) {
      continue
    }

    const matches = shots.filter(({ pair }) => {
      const other = pair?.staging

      return (
        other &&
        pose.lead === other.lead &&
        pose.support === other.support &&
        pose.guides.every((g, i) => Math.abs(g - other.guides[i]) < 40)
      )
    })

    if (matches.length >= limit) {
      throw new Error(
        'Reel ' +
          reel +
          ' repeats the same centered arrangement and changes of scale. ' +
          'Compare the storyboard rows. Break up the template with a detail that fills the page, a split view or type that becomes a label. Avoid cosmetic offsets.',
      )
    }
  }
}
