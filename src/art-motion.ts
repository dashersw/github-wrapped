import type { Canvas, SKRSContext2D } from '@napi-rs/canvas'

type Mark = { x: number; y: number; width: number; height: number }

type Marks = Map<string | object, Mark[]>

function distance(a: Mark, b: Mark) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function similar(a: Mark, b: Mark) {
  return (
    Math.abs(a.width - b.width) < 3 + a.width * 0.12 &&
    Math.abs(a.height - b.height) < 3 + a.height * 0.12
  )
}

function nearby(mark: Mark, group: Mark[]) {
  return group.some((other) => similar(mark, other) && distance(mark, other) < 135)
}

// Match like-sized components of a stable draw group. A changed draw order
// alone is harmless if the same shapes are still near their old positions.
function jump(previous: Marks, current: Marks) {
  const inside = (p: Mark) => p.x >= 0 && p.x <= 1080 && p.y >= 100 && p.y <= 1820

  for (const [key, before] of previous) {
    const after = current.get(key)

    if (!after || after.length !== before.length) {
      continue
    }

    for (const [i, a] of before.entries()) {
      const b = after[i]
      const pixels = distance(a, b)

      if (
        pixels >= 260 &&
        inside(a) &&
        inside(b) &&
        similar(a, b) &&
        !nearby(a, after) &&
        !nearby(b, before)
      ) {
        return Math.round(pixels)
      }
    }
  }
}

// Observe the proof canvas only. Use screen coordinates so a translated or
// rotated parent cannot hide an abrupt change of anchor in a child.
export function observeArtwork(canvas: Canvas, onPanel?: (box: Mark) => void) {
  const ctx = canvas.getContext('2d')
  let previous: Marks = new Map()
  let current: Marks = new Map()
  const path: { shape: Mark; rectangular: boolean }[] = []

  function mark(x: number, y: number, w: number, h: number): Mark {
    const { a, b, c, d, e, f } = ctx.getTransform()

    if (![x, y, w, h, a, b, c, d, e, f].every(Number.isFinite)) {
      throw new Error(
        'Invalid artwork geometry. Check coordinates, dimensions and the canvas transform.',
      )
    }

    return {
      x: a * x + c * y + e,
      y: b * x + d * y + f,
      width: Math.abs(w) * Math.hypot(a, b),
      height: Math.abs(h) * Math.hypot(c, d),
    }
  }

  function record(key: string | object, value: Mark, rectangular = true) {
    const { width, height } = value

    if (ctx.globalAlpha < 0.35 || width * height < 800 || (width >= 1020 && height >= 1750)) {
      return
    }

    // Canvas serializes transparent CSS colors as rgba, independent of globalAlpha.
    if (typeof key === 'string' && key.includes('rgba(') && key.endsWith(', 0)')) {
      return
    }

    const group = current.get(key) ?? []

    group.push(value)
    current.set(key, group)

    if (rectangular) {
      onPanel?.(value)
    }
  }

  for (const method of ['fillRect', 'strokeRect'] as const) {
    const original = ctx[method].bind(ctx)

    ctx[method] = (x, y, w, h) => {
      const style = method === 'fillRect' ? ctx.fillStyle : ctx.strokeStyle

      record(method + String(style), mark(x + w / 2, y + h / 2, w, h))
      original(x, y, w, h)
    }
  }

  const drawImage = ctx.drawImage

  ctx.drawImage = (image: Parameters<SKRSContext2D['drawImage']>[0], ...args: number[]) => {
    const [x, y, w = image.width, h = image.height] = args.slice(-4)

    record(image, mark(x + w / 2, y + h / 2, w, h))
    Reflect.apply(drawImage, ctx, [image, ...args])
  }

  // A path used only for clipping is not a painted object.
  const begin = ctx.beginPath.bind(ctx)

  ctx.beginPath = () => {
    path.length = 0
    begin()
  }

  for (const method of ['arc', 'ellipse', 'rect', 'roundRect'] as const) {
    const original = ctx[method]

    ctx[method] = (x: number, y: number, r: number, ...args: unknown[]) => {
      const h = Number(args[0])

      const rectangular = method === 'rect' || method === 'roundRect'
      const shape = rectangular
        ? mark(x + r / 2, y + h / 2, r, h)
        : mark(x, y, 2 * r, method === 'arc' ? 2 * r : 2 * h)

      path.push({ shape, rectangular })
      Reflect.apply(original, ctx, [x, y, r, ...args])
    }
  }

  for (const method of ['fill', 'stroke'] as const) {
    const original = ctx[method]

    ctx[method] = (...args: unknown[]) => {
      if (typeof args[0] !== 'object') {
        const style = method === 'fill' ? ctx.fillStyle : ctx.strokeStyle

        for (const { shape, rectangular } of path) {
          record(method + String(style), shape, rectangular)
        }
      }

      Reflect.apply(original, ctx, args)
    }
  }

  return {
    finish(firstFrame: boolean) {
      const pixels = firstFrame ? undefined : jump(previous, current)

      path.length = 0
      previous = current
      current = new Map()

      return pixels
    },
  }
}
