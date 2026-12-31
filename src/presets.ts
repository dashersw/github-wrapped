import { each, turn, tools, ease, fract } from './paint.ts'
import type { Collection } from './paint.ts'
import type { ArtworkFrame } from './types.ts'
import { mix } from './themes.ts'
import { instruments } from './instruments.ts'
import { games } from './games.ts'
import { technology } from './technology.ts'
import { nature } from './nature.ts'
import { graphics } from './graphics.ts'

const { sin, cos, PI } = Math

const originals = {
  wave({ p, at, box, ramp, a, b, ink, light, dark }) {
    at(0, 0, -0.12, () => {
      each(52, (i) => {
        const j = i - 25.5
        const x = j * 22
        const y = 65 * sin(j * 0.14 + p)
        const h =
          32 + 160 * (0.5 + 0.5 * cos(j * 0.31 - p * 2)) * (0.7 + 0.3 * sin(j * 0.16 + p * 3))

        box(x, y + 6, 15, h * 2, dark, 8)
        box(x, y, 16, h * 2, ramp(0, y - h, 0, y + h, light, a, b, ink), 8)
        box(x, y - h - 23, 14, 9, ink, 3)
      })
    })
  },
  grid({ field, p, at, box, ramp, ink, a, b, light, dark }) {
    field(16, 9, (x, y, i, j) => {
      const d = Math.hypot(i - 8 - 3 * cos(p), j - 4 - 2 * sin(p))
      const wave = 0.5 + 0.5 * cos(d - p * 2)

      at(x, y, PI * wave + p / 2, () => {
        box(3, 4, 58, 8 + 38 * wave, dark + '88', 23)
        box(0, 0, 58, 8 + 38 * wave, ramp(-26, -13, 28, 12, light, wave > 0.72 ? a : ink, b), 23)
      })
    })
  },
  tunnel({ p, t, at, box, light, ink, b, a, ramp }) {
    each(26, (i) => {
      const k = (i + fract(t * 3)) / 26
      const r = 15 + 685 * k * k

      at(139 * sin(p) * (1 - k), 62 * cos(p) * (1 - k), k * 1.6 + p * 0.25, () => {
        const g = ramp(-r, -r, r, r, a, i % 4 ? ink : b, light)

        box(0, 0, 2 * r, 2 * r, g, 0.29 * r, 0.2 + 17 * k * ease(k * 13))
      })
    })
  },
  orbit({ p, days, at, line, dot, oval, ticks, ink, a, b, light, dark, white, ball }) {
    const peak = Math.max(1, ...days)

    ticks(203, 120, 18, 2, ink)
    at(0, 0, p * 0.25, () => {
      days.forEach((v, i) => {
        const q = (turn * i) / days.length
        const k = Math.log1p(v) / Math.log1p(peak)
        const r = 220 + 91 * k

        line(210 * cos(q), 210 * sin(q), r * cos(q), r * sin(q), 3, v ? mix(ink, a, k) : b)
      })
    })
    each(4, (_, u) =>
      at(0, 0, PI * u + p * 0.24, () => {
        const h = 59 + 22 * sin(p * 2)

        oval(0, 0, 176, h, ink, 4)
        const x = 176 * cos(p + u * turn)
        const y = h * sin(p + u * turn)

        dot(x, y, 17, ball(x, y, 17, white, b, dark))
      }),
    )
    dot(0, 0, 62, ball(0, 0, 62, light, a, b, dark))
  },
  ribbon({ p, oval, ink, bg, a, b, light }) {
    each(81, (_, u) => {
      const x = 1190 * u - 595
      const y = 100 * sin(u * turn + p)
      const q = 1.05 * sin(u * PI * 3 - p)
      const color = mix(
        mix(ink, a, 0.5 + 0.5 * cos(8 * u + p)),
        mix(b, light, u),
        0.5 + 0.5 * sin(u * 17 + p),
      )

      oval(x, y, 76, 205, bg, 0, q)
      oval(x, y, 76, 205, color, 8, q)
    })
  },
} satisfies Collection

export const collections = {
  classic: originals,
  sound: instruments,
  code: technology,
  games,
  nature,
  graphics,
}
const presets = { ...originals, ...instruments, ...technology, ...games, ...nature, ...graphics }

export type Motion = keyof typeof presets
export const motions = Object.keys(presets) as Motion[]

export function animate(kind: Motion, frame: ArtworkFrame) {
  const { ctx } = frame

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  presets[kind](tools(frame))
  ctx.restore()
}
