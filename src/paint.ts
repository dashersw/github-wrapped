import type { ArtworkFrame } from './types.ts'
import { mix } from './themes.ts'

export const turn = 2 * Math.PI
export const fract = (n: number) => n - Math.floor(n)
export const seed = (i: number) => fract(Math.sin(i * 47.15 + 1) * 3758.31)
export const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t))

  return x * x * (3 - 2 * x)
}

export function each(n: number, draw: (index: number, u: number) => void) {
  for (let i = 0; i < n; i++) {
    draw(i, i / n)
  }
}

type Paint = ArtworkFrame['ctx']['fillStyle']

export type Point = [number, number]

export function tools({ ctx: c, t, days, months, colors }: ArtworkFrame) {
  const { paper: bg, ink, primary: a, secondary: b, highlight: light } = colors
  const p = t * turn
  const dark = mix(bg, '#110d0b', 0.94)
  const white = mix(light, '#ffffff', 0.85)
  const shadow = mix(bg, dark, 0.38)
  const tone = (amount: number) => mix(bg, ink, amount)

  function ramp(x: number, y: number, u: number, v: number, ...colors: string[]) {
    const g = c.createLinearGradient(x, y, u, v)

    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))

    return g
  }

  function ball(x: number, y: number, r: number, ...colors: string[]) {
    const g = c.createRadialGradient(x - r * 0.28, y - r * 0.36, 0, x, y, r * 1.08)

    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))

    return g
  }

  function finish(fill: Paint, width = 0) {
    if (width) {
      c.strokeStyle = fill
      c.lineWidth = width
      c.stroke()
    } else {
      c.fillStyle = fill
      c.fill()
    }
  }

  function box(x: number, y: number, w: number, h: number, fill: Paint, r = 0, width = 0) {
    c.beginPath()
    c.roundRect(x - w / 2, y - h / 2, w, h, r)
    finish(fill, width)
  }

  function oval(x: number, y: number, w: number, h: number, fill: Paint, width = 0, rotation = 0) {
    c.beginPath()
    c.ellipse(x, y, w, h, rotation, 0, turn)
    finish(fill, width)
  }

  function dot(x: number, y: number, r: number, fill: Paint, width = 0) {
    oval(x, y, r, r, fill, width)
  }

  function path(points: Point[], fill: Paint, width = 0, closed = false) {
    c.beginPath()

    for (const [x, y] of points) {
      c.lineTo(x, y)
    }

    if (closed) {
      c.closePath()
    }

    finish(fill, width)
  }

  function line(x: number, y: number, u: number, v: number, width: number, color: Paint) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    finish(color, width)
  }

  function trace(n: number, point: (u: number, i: number) => Point, fill: Paint, width = 0) {
    c.beginPath()

    for (let i = 0; i <= n; i++) {
      const [x, y] = point(i / n, i)

      c.lineTo(x, y)
    }

    finish(fill, width)
  }

  function at(x: number, y: number, angle: number, draw: () => void) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    draw()
    c.restore()
  }

  function field(
    cols: number,
    rows: number,
    draw: (x: number, y: number, i: number, j: number) => void,
  ) {
    each(cols, (i, u) =>
      each(rows, (j, v) => draw((u + 0.5 / cols - 0.5) * 1080, (v + 0.5 / rows - 0.5) * 640, i, j)),
    )
  }

  function gleam(x: number, y: number, r: number, color: Paint = white) {
    c.beginPath()
    c.moveTo(x, y - r)

    for (const [sx, sy] of [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ]) {
      const end = sx === sy ? [0, sy * r] : [sx * r, 0]

      c.quadraticCurveTo(x + sx * r * 0.07, y + sy * r * 0.07, x + end[0], y + end[1])
    }

    finish(color)
  }

  function halo(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)

    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    dot(x, y, r, g)
  }

  function foot(x: number, y: number, w: number, h: number) {
    c.save()
    c.translate(x, y)
    c.scale(1, h / w)
    halo(0, 0, w, dark + '99')
    c.restore()
  }

  function label(text: string, x: number, y: number, size: number, color: Paint) {
    c.font = 'bold ' + size + 'px Menlo, monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(text, x, y)
  }

  function ticks(r: number, n: number, l: number, stroke: number, color: Paint) {
    each(n, (i, u) =>
      at(0, 0, u * turn, () => line(r - (i % 5 ? l * 0.45 : l), 0, r, 0, stroke, color)),
    )
  }

  return {
    c,
    t,
    p,
    days,
    months,
    ink,
    bg,
    a,
    b,
    light,
    dark,
    white,
    shadow,
    tone,
    ramp,
    ball,
    box,
    oval,
    dot,
    path,
    line,
    trace,
    at,
    field,
    gleam,
    halo,
    foot,
    label,
    ticks,
  }
}

export type Brushes = ReturnType<typeof tools>
export type Collection = Record<string, (brush: Brushes) => void>
