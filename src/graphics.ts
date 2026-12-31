import { each, turn, seed } from './paint.ts'
import type { Collection, Point } from './paint.ts'
import { mix } from './themes.ts'

const { cos, sin, sqrt } = Math

export const graphics = {
  prism({ p, path, line, a, b, ink, dark, white, light, gleam, ramp }) {
    line(-542, 162, -125, -22, 13, ink)
    each(13, (i) => {
      const y = 43 * i - 264 + 34 * cos(p)
      const color = i < 6 ? mix(light, a, i / 6) : mix(b, ink, (i - 6) / 6)

      path(
        [
          [109, -32],
          [545, y],
          [545, y + 41],
          [109, -20],
        ],
        color,
      )
    })
    const tri: Point[] = [
      [-274, 221],
      [0, -244],
      [274, 221],
    ]

    path(tri, ramp(-60, -200, 60, 220, light + 'dc', b + '84', dark + 'd1'))
    path(
      [
        [-274, 221],
        [0, -244],
        [-102, 110],
      ],
      white + '94',
    )
    path(
      [
        [-274, 221],
        [274, 221],
        [-102, 110],
      ],
      ink + '77',
    )
    path(tri, ink, 7, true)
    line(-144, -18, 126, -25, 10, white)
    gleam(124, -28, 43 + 17 * sin(p * 2))
  },
  fan({ p, at, box, dot, ink, a, b, light, dark, foot, ramp }) {
    foot(0, 242, 437, 70)
    each(36, (i) =>
      at(0, 216, (i - 17.5) * (0.075 + 0.016 * sin(p)), () => {
        const color = mix(a, b, i / 35)

        box(0, -253, 68, 494, dark, 31)
        box(0, -253, 63, 489, ramp(0, -502, 0, -12, light, color, ink), 31)
        dot(0, -464, 14, ink)
        box(0, -335, 5, 131, light)
      }),
    )
    dot(0, 216, 68, ink)
    dot(0, 216, 31, light)
    dot(0, 216, 13, dark)
  },
  stairs({ t, months, box, a, b, ink, light, white, dark, oval, ramp, label, gleam }) {
    const peak = Math.max(1, ...months)
    const best = months.indexOf(peak)

    each(12, (i) => {
      const h = (424 * months[i]) / peak
      const x = (i - 5.5) * 82
      const y = 192 - h
      const k = Math.exp(-((i - 12 * t) ** 2) * 0.65)
      const color = i === best ? b : mix(a, ink, 0.44)
      const shine = x - 20 + 41 * k

      label('JFMAMJJASOND'[i], x, 262, 32, ink)
      if (!h) {
        oval(x, 192, 33, 12, ink, 2)

        return
      }

      const coat = ramp(
        x - 34,
        0,
        x + 34,
        0,
        mix(color, dark, 0.72),
        color,
        mix(color, white, 0.33),
        color,
        mix(color, dark, 0.41),
      )

      oval(x, 192, 34, 13, mix(color, dark, 0.56))
      box(x, 192 - h / 2, 68, h, coat)
      box(shine, 192 - h / 2, 4, h, white + '44')
      oval(x, y, 34, 13, mix(color, white, 0.5))
      oval(x, y, 34, 13, light, 2)
      if (i === best) {
        gleam(x, y - 48, 23 + 7 * k, ink)
      }
    })
  },
  loom({ p, line, a, b, ink, light, dark, ramp }) {
    each(16, (i) => {
      const x = i * 70 - 525

      line(x, -320, x, 320, 42, ramp(x - 21, 0, x + 21, 0, dark, ink, light, ink))
    })
    each(9, (j) => {
      const y = j * 72 - 288 + 22 * sin(p + j)
      const color = j % 3 ? a : b

      line(-540, y, 540, y, 43, ramp(0, y - 22, 0, y + 22, light, color, dark))
      each(8, (i) => {
        const x = i * 140 - 525 + (j % 2) * 70

        line(x, y - 8, x, y + 8, 42, ramp(x - 21, 0, x + 21, 0, dark, ink, light, ink))
      })
    })
  },
  pendulum({ p, line, dot, a, b, ink, ball, dark, white, foot }) {
    foot(0, 255, 503, 38)
    each(14, (i) => {
      const x = i * 55 - 358
      const q = 0.39 * sin(p * 2 + i * 0.45)
      const len = 330 + i * 13
      const X = x + len * sin(q)
      const Y = len * cos(q) - 293

      line(x - 7, -289, X - 7, Y, 3, ink)
      line(x + 7, -289, X + 7, Y, 3, ink)
      dot(x, -289, 8, ink)
      dot(X, Y, 35, ball(X, Y, 35, white, i % 2 ? a : b, dark))
    })
  },
  shutter({ p, dot, ticks, at, path, a, b, dark, white, ink, light, ramp, ball, foot }) {
    foot(0, 290, 380, 34)
    dot(0, 0, 287, ramp(0, -290, 0, 290, ink, dark))
    ticks(271, 120, 21, 3, white)
    dot(0, 0, 243, dark)
    const r = 96 + 49 * cos(p * 2)

    each(12, (_, u) =>
      at(0, 0, u * turn + p * 0.22, () => {
        path(
          [
            [r, -23],
            [208, -101],
            [236, 0],
            [r, 68],
          ],
          ramp(r, 0, 235, 0, b, a, light),
        )
        path(
          [
            [r, -23],
            [208, -101],
          ],
          dark,
          3,
        )
      }),
    )
    dot(0, 0, r, ball(0, 0, r, a, b, dark))
    dot(-0.35 * r, -0.4 * r, 0.16 * r, white + 'a5')
  },
  paper({ p, at, box, a, b, ink, white, foot, dark, dot }) {
    foot(0, 247, 492, 55)
    each(13, (i) =>
      at((i - 6) * 55, 76 * sin(p + i * 0.35), 0.45 * cos(p + i * 0.25), () => {
        box(6, 7, 229, 356, dark + 'aa', 9)
        box(0, 0, 224, 350, i % 3 ? white : a, 9)
        box(0, 0, 224, 350, dark, 9, 3)
        box(0, -57, 179, 164, i % 2 ? b : ink, 6)
        dot(0, -57, 58, a)
        dot(0, -57, 33, i % 2 ? b : ink)
        each(4, (j) => box(-88 + 80 * seed(j) * 0.45 + 43, 52 + j * 27, 86 + 72 * seed(j), 9, dark))
      }),
    )
  },
  hourglass({ t, path, dot, line, box, oval, light, a, b, white, ink, foot, ramp }) {
    foot(0, 268, 387, 61)

    for (const s of [-1, 1]) {
      const y = 212 * sqrt(1 - t)

      path(
        [
          [-212, s * 224],
          [212, s * 224],
          [0, 0],
        ],
        ramp(-212, 0, 212, 0, ink + '60', white + 'aa', ink + '22', white + '88'),
      )
      const points: Point[] = [
        [-y * 0.92, s * y],
        [y * 0.92, s * y],
        [s === 1 ? 196 : 0, s === 1 ? 212 : 0],
        [s === 1 ? -196 : 0, s === 1 ? 212 : 0],
      ]

      path(points, ramp(-187, 0, 181, 0, b, a, light))
      oval(0, s * y, 0.92 * y, 0.08 * y, light)
      line(-212, s * 224, 0, 0, 8, ink)
      line(212, s * 224, 0, 0, 8, ink)
      line(159, s * 200, 112, s * 144, 8, white)
      box(0, 249 * s, 548, 42, ink, 18)
      box(0, 244 * s, 489, 6, a, 3)
    }

    each(28, (i) => dot(4 * sin(i), ((i / 28 + t * 3) % 1) * 218, 3, a))
  },
  calendar({ days, box, t, ink, a, b, light, tone, line, label }) {
    const cols = Math.ceil(days.length / 7)
    const w = 982 / cols
    const peak = Math.max(1, ...days)

    days.forEach((v, i) => {
      const x = (Math.floor(i / 7) + 0.5) * w - 491
      const y = ((i % 7) - 3) * 64
      const pulse = Math.exp(-((i / days.length - t) ** 2) * 234)
      const k = sqrt(v / peak)
      const color = v ? mix(ink, a, k) : tone(0.14)

      box(x, y, Math.min(w * 0.8, 86), 16 + k * 39, mix(color, light, pulse), 4)
    })
    const cursor = 982 * t - 491

    line(cursor, -246, cursor, 248, 4, b)

    for (const s of [-1, 1]) {
      box(cursor, s * 245, 16, 16, b, 4)
    }

    label('01', -470, -268, 22, ink)
    label(String(days.length), 470, -268, 22, ink)
  },
  skyline({ days, box, dot, t, a, b, light, ink, white, ball }) {
    const n = Math.min(48, days.length)
    const peak = Math.max(1, ...days)

    each(n, (i, u) => {
      const h = 19 + 441 * sqrt(days[days.length - n + i] / peak)
      const x = (u - 0.5) * 1000 + 500 / n
      const pulse = 0.5 + 0.5 * cos(t * turn * 2 + u * 8)

      box(x, 263 - h / 2, Math.min(780 / n, 85), h, mix(ink, b, pulse), 6)
      const y = 236 - h - 41 * pulse

      dot(x, y, Math.min(11, 400 / n), ball(x, y, 11, white, light, a))
    })
  },
} satisfies Collection
