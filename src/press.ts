import { createCanvas, Path2D, type Canvas, type Image, type SKRSContext2D } from '@napi-rs/canvas'
import { place, type Placement } from './stage.ts'

type Context = SKRSContext2D

type Area = { x: number; y: number; width: number; height: number }

type Mount = {
  paper: string
  ink: string
  margin: number
  line?: number
  offset?: readonly [right: number, down: number, ink: string]
}

// The artist specifies the image opening. The paper and the solid second
// impression sit outside it. Both turn with the subject, never with the page.
export function mount(ctx: Context, pose: Placement, style: Mount, paint: (area: Area) => void) {
  const { paper, ink, margin, line = 3, offset } = style

  if (
    ![margin, line].every((v) => Number.isFinite(v) && v >= 0) ||
    (offset && !offset.slice(0, 2).every(Number.isFinite))
  ) {
    throw new Error('Use a nonnegative print margin and line width and finite offsets.')
  }

  place(ctx, pose, (area) => {
    const w = area.width + 2 * margin
    const h = area.height + 2 * margin

    if (offset) {
      ctx.fillStyle = offset[2]
      ctx.fillRect(offset[0] - margin, offset[1] - margin, w, h)
    }

    ctx.fillStyle = paper
    ctx.fillRect(-margin, -margin, w, h)
    if (line) {
      ctx.strokeStyle = ink
      ctx.lineWidth = line
      ctx.strokeRect(-margin, -margin, w, h)
    }

    const opening = new Path2D()

    opening.rect(0, 0, area.width, area.height)
    ctx.clip(opening)

    return paint(area)
  })
}

// Fit the screen first, then move its center only as far as necessary.
// The box follows the actual source aspect, including when a second
// screenshot in the same shot has different dimensions.
export function showScreen(
  ctx: Context,
  source: Canvas | Image,
  pose: Placement,
  { bounds, border }: { bounds?: Area; border?: Mount } = {},
) {
  const { width, height } = ctx.canvas
  const box = bounds ?? { x: 0, y: 0, width, height }
  const w = source.width
  const h = source.height

  if (
    ![
      box.x,
      box.y,
      box.width,
      box.height,
      pose.x,
      pose.y,
      pose.width,
      pose.height,
      pose.degrees,
      w,
      h,
    ].every(Number.isFinite) ||
    Math.min(w, h, pose.width, pose.height, box.width, box.height) <= 0 ||
    box.x < 0 ||
    box.y < 0 ||
    box.x + box.width > width ||
    box.y + box.height > height
  ) {
    throw new Error(
      'Use a positive screen and placement with finite coordinates and bounds inside the page.',
    )
  }

  const angle = (pose.degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const across = w * Math.abs(cos) + h * Math.abs(sin)
  const down = h * Math.abs(cos) + w * Math.abs(sin)
  const scale = Math.min(pose.width / w, pose.height / h, box.width / across, box.height / down)
  const dx = (across * scale) / 2
  const dy = (down * scale) / 2
  const x = Math.max(box.x + dx, Math.min(box.x + box.width - dx, pose.x))
  const y = Math.max(box.y + dy, Math.min(box.y + box.height - dy, pose.y))
  const fit = { x, y, width: w * scale, height: h * scale, degrees: pose.degrees }
  const paint = () => ctx.drawImage(source, 0, 0, fit.width, fit.height)

  if (border) {
    mount(ctx, fit, border, paint)
  } else {
    place(ctx, fit, paint)
  }

  // Return page coordinates so a cursor or callout can be drawn upright
  // after the rotation has been restored.
  return (u: number, v: number) => {
    const right = (u - 0.5) * fit.width
    const lower = (v - 0.5) * fit.height

    return {
      x: x + right * cos - lower * sin,
      y: y + right * sin + lower * cos,
      visible: u >= 0 && u <= 1 && v >= 0 && v <= 1,
    }
  }
}

// Generate the same paper fibers once for every frame. A fresh random
// texture on each frame shimmers after compression and obscures fine type.
function makeTile() {
  const tile = createCanvas(193, 193)
  const c = tile.getContext('2d')
  const pixels = c.createImageData(tile.width, tile.height)
  let seed = 8147

  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const tone = seed >>> 31 ? 255 : 0

    pixels.data.fill(tone, i, i + 3)
    pixels.data[i + 3] = (seed >>> 22) & 255
  }

  c.putImageData(pixels, 0, 0)

  return tile
}

let tile: ReturnType<typeof makeTile> | undefined

/** Lay down one page-aligned impression under the current clipping path. */
export function grain(ctx: Context, strength = 0.055) {
  if (!Number.isFinite(strength) || strength < 0 || strength > 1) {
    throw new Error('Choose a grain strength between zero and one.')
  }

  if (!strength) {
    return
  }

  tile ??= makeTile()
  const pattern = ctx.createPattern(tile, 'repeat')

  if (!pattern) {
    throw new Error('Unable to prepare the paper texture.')
  }

  ctx.save()
  try {
    ctx.resetTransform()
    ctx.globalAlpha *= strength
    ctx.fillStyle = pattern
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  } finally {
    ctx.restore()
  }
}
