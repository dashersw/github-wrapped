import type { Canvas } from '@napi-rs/canvas'
import type { Ink } from './composition.ts'

type Picture = { pixels: Uint8ClampedArray; width: number; height: number; paper: number[] }

export function picture(canvas: Canvas, x: number, y: number, width: number, height: number) {
  const pixels = canvas.getContext('2d').getImageData(x, y, width, height).data
  // Estimate the stock from a coarse color histogram. A photo filling the
  // whole frame has no dependable paper color. Leave those shots to the eye.
  const bins = new Map<number, number[]>()
  let common = [0, 0, 0, 0]

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]
    const g = pixels[i + 1]
    const b = pixels[i + 2]
    const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4)
    const bin = bins.get(key) ?? [0, 0, 0, 0]

    bin[0]++
    bin[1] += r
    bin[2] += g
    bin[3] += b
    bins.set(key, bin)
    if (bin[0] > common[0]) {
      common = bin
    }
  }

  if (common[0] < width * height * 0.2) {
    return
  }

  return { pixels, width, height, paper: common.slice(1).map((s) => s / common[0]) }
}

function inside(box: Ink, x: number, y: number, pad = 0) {
  return Math.abs(x - box.x) <= box.width / 2 + pad && Math.abs(y - box.y) <= box.height / 2 + pad
}

// Pick shots for visual review. Count changes away from the words and
// their backing strips. Only compare within the same chapter. A breathing
// pause, an intricate small gesture and a static image can all rank alike.
export function subjectChange(
  before: Uint8ClampedArray,
  after: Uint8ClampedArray,
  width: number,
  height: number,
  exclude: readonly Ink[],
) {
  const trim = Math.round(height / 15)
  let changed = 0
  let clear = 0

  for (let y = trim; y < height - trim; y++) {
    for (let x = 0; x < width; x++) {
      const cx = ((x + 0.5) * 1080) / width
      const cy = ((y + 0.5) * 1920) / height

      if (exclude.some((area) => inside(area, cx, cy, 56))) {
        continue
      }

      clear++
      const i = 4 * (y * width + x)

      if (
        Math.abs(before[i] - after[i]) > 42 ||
        Math.abs(before[i + 1] - after[i + 1]) > 42 ||
        Math.abs(before[i + 2] - after[i + 2]) > 42
      ) {
        changed++
      }
    }
  }

  // Avoid ranking a full-page typographic reveal on a sliver of paper.
  return clear < width * height * 0.2 ? undefined : changed / (width * (height - 2 * trim))
}

// Check both ways. A camera may uncover the subject, or pull away and
// leave an empty space for the title. Both can tell a story.
function occupied(view: Picture, former: Ink[], now: Ink[]) {
  const { pixels, width, height, paper } = view
  const amounts: number[] = []

  for (const area of former) {
    let filled = 0
    let size = 0

    for (let y = 0; y < height; y++) {
      const cy = ((y + 0.5) * 1920) / height

      if (Math.abs(cy - area.y) > area.height / 2) {
        continue
      }

      for (let x = 0; x < width; x++) {
        const cx = ((x + 0.5) * 1080) / width

        if (!inside(area, cx, cy) || now.some((p) => inside(p, cx, cy, 32))) {
          continue
        }

        const i = (y * width + x) * 4

        size++
        if (paper.some((c, j) => Math.abs(pixels[i + j] - c) > 30)) {
          filled++
        }
      }
    }

    // Ignore slivers from tightening a line or settling after a move.
    if (size >= width * height * 0.006) {
      amounts.push(filled / size)
    }
  }

  return amounts
}

export function exchange(
  open: Picture | undefined,
  land: Picture | undefined,
  before: Ink[],
  after: Ink[],
) {
  if (!open || !land || !before.length || !after.length) {
    return
  }

  const regions = [...occupied(land, before, after), ...occupied(open, after, before)]

  if (regions.length) {
    return Math.max(...regions)
  }
}

// Rank lightly occupied scenes for comparison. Give an edge-to-edge
// photograph the benefit of the doubt if there's no clear paper color.
export function pictureArea(view: Picture | undefined, captions: Ink[]) {
  const field = { x: 540, y: 960, width: 1080, height: 1650 }

  return view ? (occupied(view, [field], captions)[0] ?? 1) : 1
}

// A bar of type can stay perfectly legible while it travels straight over
// the subject. Look for art in its path at both ends of a shot. The middle
// frame may show a deliberate wipe, so send the result to a human editor.
export function crossing(open: Picture | undefined, land: Picture | undefined, readings: Ink[][]) {
  const first = readings[0]
  const last = readings.at(-1)

  if (
    !open ||
    !land ||
    readings.length < 3 ||
    !last ||
    readings.some((pose) => pose.length !== 2)
  ) {
    return
  }

  for (const [k, a] of first.entries()) {
    const b = last[k]
    const dy = Math.abs(b.y - a.y)
    const width = Math.min(a.width, b.width)

    if (
      width < 500 ||
      dy < 710 ||
      Math.min(a.y, b.y) > 805 ||
      Math.max(a.y, b.y) < 1115 ||
      Math.abs(b.x - a.x) > 300 ||
      readings.some((pose) => Math.abs(pose[k].x - 540) > pose[k].width / 2)
    ) {
      continue
    }

    const band = {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      width: 0.75 * width,
      height: Math.min(250, dy * 0.28),
    }

    const [before] = occupied(open, [band], first)
    const [after] = occupied(land, [band], last)

    if (before >= 0.35 && after >= 0.35) {
      const distances = readings.slice(1, -1).map((pose) => Math.abs(pose[k].y - band.y))
      const closest = 1 + distances.indexOf(Math.min(...distances))

      return { role: k === 0 ? 'headline' : 'caption', closest, amount: Math.min(before, after) }
    }
  }
}
