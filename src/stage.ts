import type { SKRSContext2D } from '@napi-rs/canvas'
import { keyframes } from './keyframes.ts'
import { drawText, type Lettering } from './typography.ts'

type Context = SKRSContext2D

type Key = readonly [
  at: number,
  x: number,
  y: number,
  width: number,
  height: number,
  degrees?: number,
]

export interface Placement {
  /** Optical center on the canvas. Width and height describe the unrotated area. */
  x: number
  y: number
  width: number
  height: number
  degrees: number
}

function path(keys: readonly Key[]) {
  const values = keys.map(([at, x, y, width, height, degrees = 0]) => {
    if (width <= 0 || height <= 0) {
      throw new Error('Placements need positive width and height.')
    }

    return [at, x, y, width, height, degrees] as const
  })
  const [first, second, ...rest] = values

  if (!first || !second) {
    throw new Error('Draw each moving layer at two or more times.')
  }

  const read = keyframes(first, second, ...rest)

  return (time: number): Placement => {
    const [x, y, width, height, degrees] = read(time)

    return { x, y, width, height, degrees }
  }
}

// Move any number of named layers on independent clocks. There are no
// reserved roles, slots, fonts, drawing order, entrances or exits.
export function stage<Layer extends string>(layers: Record<Layer, readonly Key[]>) {
  const paths = Object.keys(layers).map((key) => [key, path(layers[key as Layer])] as const)

  return (time: number) =>
    Object.fromEntries(paths.map(([key, read]) => [key, read(time)])) as Record<Layer, Placement>
}

type Area = { x: number; y: number; width: number; height: number }

// Local drawing uses the layer's top-left corner. Never rescale the canvas.
// A source can overflow the layer. The artist decides where to clip.
export function place(
  ctx: Context,
  { x, y, width, height, degrees }: Placement,
  paint: (area: Area) => void,
) {
  if (![x, y, width, height, degrees].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error('Use finite placement coordinates, an angle and a positive area.')
  }

  ctx.save()
  try {
    ctx.translate(x, y)
    ctx.rotate((degrees * Math.PI) / 180)
    ctx.translate(-width / 2, -height / 2)
    const result: unknown = paint({ x: 0, y: 0, width, height })

    if (result instanceof Promise) {
      throw new Error('Load media before place. Draw each layer synchronously.')
    }
  } finally {
    ctx.restore()
  }
}

type Style = Pick<Lettering, 'face' | 'color' | 'tracking' | 'align' | 'gap'> & { size?: number }

// Set a line or an entire lockup against a moving edge. The breaks hold
// throughout the shot. Use separate tracks to animate lines independently.
export function title(
  ctx: Context,
  area: Placement,
  text: string | readonly string[],
  style: Style,
) {
  place(ctx, area, ({ width, height }) => {
    const { size = height * 2, align = 'center' } = style

    drawText(ctx, text, { left: 0, center: width / 2, right: width }[align], height / 2, {
      ...style,
      size,
      align,
      maxWidth: width,
      maxHeight: height,
    })
  })
}
