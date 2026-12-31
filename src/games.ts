import { each, turn, seed, fract } from './paint.ts'
import type { Collection } from './paint.ts'
import { mix } from './themes.ts'

const { cos, sin, abs, PI } = Math

export const games = {
  pinball({ p, field, at, ball, dot, ramp, line, box, light, white, dark, a, b, gleam }) {
    box(0, 0, 981, 594, dark, 82)
    box(0, 0, 950, 559, a, 66, 6)
    field(6, 3, (x, y, i, j) => {
      const X = x * 0.86
      const Y = y * 0.82
      const color = (i + j) % 2 ? a : b

      dot(X, Y, 61, ramp(X, Y - 61, X, Y + 61, light, color, dark))
      dot(X, Y, 52, dark)
      dot(X, Y, 42, ball(X, Y, 42, white, color, dark))
      at(X, Y, p + i * 0.2, () =>
        each(5, (_, u) => dot(47 * cos(u * turn), 47 * sin(u * turn), 4, light)),
      )
    })

    for (const s of [-1, 1]) {
      line(s * 233, 217, s * 73, 232 - 24 * sin(p * 2), 28, a)
    }

    const x = 431 * sin(2 * p)
    const y = 218 * cos(3 * p)

    dot(x + 5, y + 9, 43, dark + 'aa')
    dot(x, y, 39, ball(x, y, 39, white, '#a8a39f', dark, white))
    gleam(x - 14, y - 11, 13)
  },
  racers({ t, at, line, box, oval, light, white, ink, a, b, dark, label }) {
    each(4, (i) => {
      const y = i * 146 - 216

      for (let j = 0; j < 10; j++) {
        const x = 1200 * fract(j / 10 - t) - 600

        line(x, y + 72, x + 62, y + 72, 4, ink)
      }

      const x = (fract(0.1 + t * (0.74 + 0.08 * i) + seed(i + 2)) - 0.5) * 1550

      at(x, y, 0, () => {
        const color = i % 2 ? a : b

        for (const s of [-1, 1]) {
          box(-72, s * 45, 59, 26, dark, 7)
          box(65, s * 45, 48, 25, dark, 7)
          box(-9, s * 27, 164, 22, color, 8)
          box(-112, s * 17, 29, 60, color, 7)
          box(107, s * 18, 24, 55, color, 7)
        }

        oval(0, 0, 114, 31, color)
        box(12, 0, 184, 9, light, 4)
        oval(7, 0, 34, 23, dark)
        oval(1, 0, 17, 17, white)
        label('0' + (i + 1), -70, 0, 21, dark)
        each(3, (j) => line(-144, j * 25 - 25, -244 - j * 22, j * 25 - 25, 5, ink))
      })
    })
  },
  maze({ p, field, at, line, dot, a, b, ink, tone }) {
    field(13, 8, (x, y, i, j) =>
      at(x, y, PI / 4 + (PI / 2) * (0.5 + 0.5 * sin(p + i * 0.8 - j)), () => {
        const color = (i + j) % 5 ? ink : a

        line(-46, 5, 46, 5, 23, tone(0.28))
        line(-46, 0, 46, 0, 22, color)
        line(-46, 0, 46, 0, 5, tone(0.6))
        dot(34 * sin(i * 0.36 + j + p * 2), 0, 9, b)
      }),
    )
  },
  paddle({ t, box, dot, ball, light, white, dark, a, b, tone, label }) {
    box(0, 0, 972, 560, dark, 32)
    box(0, 0, 944, 532, tone(0.33), 23, 3)
    each(15, (i) => box(0, i * 35 - 245, 5, 18, white + '85'))
    label('01', -68, -200, 57, a)
    label('02', 68, -200, 57, b)
    const pos = (u: number) => 2 * abs(fract(u) * 2 - 1) - 1
    const x = pos(t * 2)
    const y = pos(t * 3)

    for (const s of [-1, 1]) {
      box(s * 428, y * 150 * s * x, 32, 175, s === 1 ? a : b, 16)
      box(s * 423, y * 150 * s * x, 5, 151, white, 3)
    }

    each(16, (i) => {
      const u = t - (16 - i) / 354

      dot(389 * pos(u * 2), 218 * pos(u * 3), i * 1.35, mix(dark, light, i / 16))
    })
    dot(x * 389, y * 218, 24, ball(x * 389, y * 218, 24, white, light, a))
  },
  cards({ p, at, box, path, dot, label, ink, light, a, b, dark, white, foot }) {
    foot(0, 242, 459, 76)
    each(9, (i) => {
      const q = (i - 4) * (0.18 + 0.05 * sin(p))
      const color = i % 2 ? dark : b

      at(505 * sin(q), 432 - 505 * cos(q) - 26 * sin(p * 2 + i), q, () => {
        box(5, 11, 245, 342, dark + '66', 24)
        box(0, 0, 242, 342, white, 22)
        box(0, 0, 242, 342, dark, 22, 4)
        box(0, 0, 146, 304, a, 9, 3)
        const suit = () => {
          if (i % 2) {
            path(
              [
                [0, -62],
                [47, 0],
                [0, 62],
                [-47, 0],
              ],
              color,
            )
          } else {
            dot(-25, -15, 29, color)
            dot(25, -15, 29, color)
            path(
              [
                [-51, -3],
                [51, -3],
                [0, 56],
              ],
              color,
            )
          }
        }

        suit()
        label('A2345678K'[i], -96, -130, 34, color)
        at(-96, -92, 0, () => {
          dot(0, 0, 9, color)
        })
        each(4, (_, u) =>
          dot(51 * cos(turn * u + PI / 4), 150 * sin(turn * u + PI / 4), 9, i % 2 ? light : ink),
        )
      })
    })
  },
  confetti({ t, at, box, gleam, a, light, b, ink, white, ramp }) {
    each(147, (i) => {
      const q = seed(i) * turn
      const k = fract(t + seed(i + 8))
      const x = (180 + 488 * seed(i + 26)) * Math.sqrt(k) * cos(q)
      const y = 390 * k * sin(q) + 305 * k * k - 113
      const color = [a, ink, light, b][i % 4]

      at(x, y, q + turn * k, () => {
        if (i % 5) {
          box(
            0,
            0,
            5 + 17 * abs(cos(12 * k + i)),
            16 + 35 * seed(i + 44),
            ramp(0, -18, 0, 20, white, color),
            3,
          )
        } else {
          gleam(0, 0, 29, color)
        }
      })
    })
  },
  blocks({ t, field, at, box, path, a, b, ink, white, dark, light }) {
    field(13, 8, (x, y, i, j) => {
      const k = Math.floor(fract(seed(i) + t) * 9)

      if (j >= 8 - Math.floor(seed(i + 40) * 5) || j === k) {
        const color = j === k ? light : [a, b, ink][(i + j) % 3]

        at(x * 0.9, y * 0.91, 0, () => {
          path(
            [
              [-31, -29],
              [31, -29],
              [39, -36],
              [-23, -36],
            ],
            white,
          )
          path(
            [
              [31, -29],
              [39, -36],
              [39, 24],
              [31, 31],
            ],
            dark,
          )
          box(0, 1, 62, 60, color, 2)
          box(-6, -9, 40, 33, white + '72', 3, 4)
        })
      }
    })
  },
  targets({ p, dot, at, ticks, a, b, ink, bg, light, white, foot }) {
    foot(0, 228, 461, 56)
    each(3, (i) => {
      const x = (i - 1) * 309
      const y = 80 * cos(p + i * 2)

      at(x, y, p + i, () => {
        dot(0, 0, 186, ink)
        dot(0, 0, 178, bg)
        ticks(167, 72, 19, 3, ink)
        each(7, (j) => dot(0, 0, 143 - 20 * j, j % 2 ? white : j === 6 ? light : i % 2 ? a : b))
        dot(106, 0, 9, ink)
        dot(97, 33, 8, ink)
      })
    })
  },
  sparks({ t, at, line, dot, halo, a, b, light, ink }) {
    each(6, (i) => {
      const k = fract(t + seed(i))

      at(756 * seed(i + 17) - 378, 285 * seed(i + 12) - 142, i, () => {
        const color = [a, ink, b][i % 3]

        halo(0, 0, 42 + 120 * k, color + '44')
        each(40, (j, u) => {
          const r = (113 + seed(j) * 178) * Math.sqrt(k)
          const x = r * cos(u * turn)
          const y = r * sin(u * turn) + 70 * k * k

          line(x * (0.59 + 0.4 * k), y * (0.59 + 0.4 * k), x, y, 1 + 7 * (1 - k), color)
          dot(x, y, 9 * (1 - k), light)
        })
      })
    })
  },
  checkers({ p, at, box, dot, oval, ramp, ink, bg, a, b, light, dark, white }) {
    at(0, 0, -0.17, () => {
      each(15, (i) =>
        each(10, (j) => {
          const x = (i - 7) * 87
          const y = (j - 4.5) * 86

          if ((i + j) % 2) {
            box(x, y, 87, 86, ink)
          } else if (i % 3 || j % 3) {
            const color = i < 7 ? a : b
            const h = y - 14 * (1 + sin(p * 2 + i - j))

            oval(x, y + 6, 35, 30, mix(bg, dark, 0.31))
            dot(x, h + 6, 32, dark)
            dot(x, h, 32, ramp(x, h - 31, x, h + 29, light, color))
            dot(x, h, 24, white + 'aa', 3)
          }
        }),
      )
    })
  },
} satisfies Collection
