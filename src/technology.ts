import { each, turn, seed, fract } from './paint.ts'
import type { Collection, Point } from './paint.ts'
import { mix } from './themes.ts'

const { sin, cos, abs, PI } = Math

export const technology = {
  circuit({ p, at, line, box, halo, dot, ink, a, b, light, tone, dark, white, ramp }) {
    each(4, (_, u) =>
      at(0, 0, (u * turn) / 4, () => {
        each(15, (i) => {
          const x = (i - 7) * 21
          const j = 257 - abs(i - 7) * 8
          const X = x * 1.77
          const y = j + abs(X - x)
          const h = y + 42 + seed(i) * 193
          const color = i % 4 ? tone(0.55) : a

          line(x, 120, x, j, 4, color)
          line(x, j, X, y, 4, color)
          line(X, y, X, h, 4, color)
          line(X, h, X, h + 45, 4, color)
          dot(X, h, 7, ink)
          const v = y + fract(p / PI + seed(i)) * (h - y)

          halo(X, v, 22, a + '95')
          dot(X, v, 7, i % 2 ? light : b)
          box(x, 172, 11, 45, ramp(x - 5, 0, x + 6, 0, dark, white, '#928979'), 2)
        })
      }),
    )
    box(0, 6, 333, 333, dark, 27)
    box(0, 0, 328, 328, ramp(-160, -160, 160, 160, '#62605c', dark, '#2d292a'), 24)
    box(0, 0, 282, 282, dark, 16)
    box(0, 0, 239, 239, ramp(-124, -114, 117, 131, b, a, light), 8)
    each(6, (i) =>
      each(6, (j) => {
        const x = (i - 2.5) * 37
        const y = (j - 2.5) * 37

        box(x, y, 32, 32, dark + 'aa', 3)
        each(4, (k) => box(x, y - 10 + k * 6, 20, 3, a + '99'))
      }),
    )
    dot(-150, -143, 6, white)
  },
  terminal({ box, dot, line, t, dark, white, a, b, light, ramp, foot, label }) {
    foot(0, 254, 497, 78)
    box(0, 8, 926, 520, dark, 33)
    box(0, 0, 926, 520, ramp(-420, -285, 420, 290, '#534f4b', '#201f1e', '#101110'), 33)
    box(0, 25, 885, 427, dark, 17)
    each(3, (i) => dot(-401 + i * 33, -223, 10, [b, light, a][i]))
    label('~/src', 0, -221, 22, white)
    each(8, (i) => {
      const y = 49 * i - 142
      const progress = fract(t * 1.25 - i * 0.076 + 0.68)
      let x = -309 + 48 * (i % 3)

      label(String(21 + i), -387, y, 21, '#b2aaa3')
      each(5, (j) => {
        const w = 43 + 118 * seed(i * 13 + j)
        const length = Math.min(w, Math.max(0, progress * 1100 - x - 309))

        if (x + length <= 414 && length > 0) {
          box(x + length / 2, y, length, 23, [a, white, b, light, white][(i + j) % 5], 4)
        }

        x += w + 18
      })
      if (progress < 0.65) {
        box(-308 + 1100 * progress, y, 9, 36, light)
      }
    })
    line(-347, -160, -347, 218, 2, '#817970')
  },
  brackets({ p, at, line, a, b, ink, ramp, light, dark, white, halo }) {
    halo(0, 0, 320, b + '66')

    for (const s of [-1, 1]) {
      each(4, (i) => {
        const x = s * (115 + i * 93 + 27 * cos(p * 2 - i))

        at(x, 0, 0, () => {
          const g = ramp(0, -195, 0, 195, light, i % 2 ? a : b, ink)

          for (const dir of [-1, 1]) {
            line(11, 11, 171 * s + 11, dir * 207 + 11, 54, dark)
            line(0, 0, 171 * s, dir * 207, 54, g)
            line(0, -11, 171 * s, dir * 207 - 11, 4, white + 'a5')
          }
        })
      })
    }

    at(0, 0, 0.24 + 0.26 * cos(p), () => line(0, -232, 0, 232, 41, ramp(0, -210, 0, 211, b, a)))
  },
  lattice({ field, path, p, at, ball, dot, light, dark, a, b, ramp, white }) {
    field(10, 6, (x, y, i, j) =>
      at(x + 54 * (j % 2) - 27, y, 0, () => {
        const height = 22 + 19 * cos(p * 2 + i * 0.64 + j * 0.74)
        const top: Point[] = Array.from({ length: 6 }, (_, k) => [
          59 * cos((k * turn) / 6 + PI / 6),
          59 * sin((k * turn) / 6 + PI / 6) - height,
        ])
        const color = (i + j) % 4 ? a : b

        for (let k = 0; k < 3; k++) {
          const [x0, y0] = top[k]
          const [x1, y1] = top[k + 1]

          path(
            [
              [x0, y0],
              [x1, y1],
              [x1, y1 + height],
              [x0, y0 + height],
            ],
            mix(color, dark, 0.24 + 0.18 * k),
          )
        }

        path(top, ramp(-48, -65, 39, 41, light, color))
        path(top, white + '88', 2, true)
        dot(0, -height, 6 + 0.32 * height, ball(0, -height, 22, white, color, dark))
      }),
    )
  },
  stack({ p, at, path, line, dot, a, b, dark, white, light, foot, ramp }) {
    foot(0, 238, 431, 67)
    each(6, (i) =>
      at(58 * sin(p - i * 0.49), 143 - i * 61 + 8 * sin(p * 2 + i * 0.65), 0, () => {
        const color = [a, b, light][i % 3]

        path(
          [
            [-361, 0],
            [0, 113],
            [361, 0],
            [361, 26],
            [0, 139],
            [-361, 26],
          ],
          ramp(-360, 0, 360, 0, dark, color, dark),
        )
        path(
          [
            [-361, 0],
            [0, -113],
            [361, 0],
            [0, 113],
          ],
          ramp(-89, -90, 95, 111, light, color),
        )
        line(-361, 0, 0, 113, 3, white)
        each(4, (k) => dot(-29 - 19 * k, 117 - k * 6, 4, dark))
        if (i === 5) {
          each(9, (j) => {
            const x = j * 31 - 124

            line(x - 121, 0.31 * x + 37, x + 121, 0.31 * x - 37, 6, dark)
            line(x + 24, 0.31 * x - 7, x + 81, 0.31 * x - 25, 6, white)
          })
        }
      }),
    )
  },
  packets({ t, at, path, box, dot, a, b, white, light, ink, tone }) {
    each(6, (i) => {
      const y = i * 99 - 247
      const points: Point[] = [
        [-550, y],
        [550, y],
      ]

      path(points, tone(0.4), 3)
      each(4, (j) => {
        const x = (fract(j / 4 + t * ((i % 3) + 1) + seed(i)) - 0.5) * 1450

        at(x, y, 0, () => {
          box(0, 0, 170, 72, i % 2 ? a : b, 14)
          box(-46, 0, 61, 56, ink, 10)
          dot(-46, 0, 10, light)
          each(3, (k) => box(30, 13 * k - 13, 66 - k * 10, 5, white))
          each(3, (k) => box(-126, 17 * k - 17, 48 - k * 11, 5, ink))
        })
      })
    })
  },
  gears({ p, at, dot, box, ticks, line, ramp, ball, dark, light, a, b, white }) {
    each(3, (i) =>
      at((i - 1) * 336, 0, i === 1 ? -p + PI / 16 : p, () => {
        const color = i === 1 ? a : b
        const metal = ramp(-138, -154, 133, 145, white, color, mix(color, dark, 0.46))

        each(16, (_, u) => at(0, 0, u * turn, () => box(163, 0, 51, 33, color, 5)))
        dot(0, 0, 150, metal)
        dot(0, 0, 144, dark, 2)
        dot(0, 0, 119, dark)
        each(8, (_, u) =>
          at(0, 0, u * turn, () => {
            line(0, 0, 126, 0, 31, color)
            dot(98, 0, 7, light)
          }),
        )
        dot(0, 0, 65, metal)
        ticks(63, 40, 9, 2, dark)
        dot(0, 0, 41, dark)
        dot(0, 0, 32, ball(0, 0, 33, white, '#99918a', dark))
        box(0, 0, 42, 6, dark, 4)
      }),
    )
  },
  cursor({ p, field, at, box, path, light, a, b, white, dark, halo, ramp }) {
    const cx = 319 * cos(p)
    const cy = 133 * sin(2 * p)

    field(12, 7, (x, y, i, j) => {
      const r = Math.max(0, 1 - Math.hypot(x - cx, y - cy) / 260)
      const size = 36 + 43 * r

      at(x, y, 0.27 * r * sin(p + i), () => {
        const color = (i + j) % 3 ? a : b

        box(0, 6, size, size, dark, 12)
        box(0, 0, size, size, ramp(-25, -22, 27, 24, light, color), 12)
        box(0, 0, size * 0.58, size * 0.58, white + 'a0', 6, 2)
      })
    })
    halo(cx, cy, 158, white + '66')
    at(cx, cy, -0.33, () => {
      const points: Point[] = [
        [0, 0],
        [105, 135],
        [51, 135],
        [79, 194],
        [39, 211],
        [11, 149],
        [-24, 187],
      ]

      path(points, dark, 16, true)
      path(points, white)
    })
  },
  branches({ p, line, dot, trace, a, b, ink, bg, ball, white, dark }) {
    each(5, (i) => {
      const h = (i - 2) * 116
      const y = (u: number) => h * (0.5 - 0.5 * cos(turn * u))
      const color = [a, b, ink, b, a][i]

      trace(90, (u) => [908 * u - 454, y(u)], color, 8)
      each(3, (j) => {
        const v = 0.25 + 0.25 * j

        dot(908 * v - 454, y(v), 19, bg)
        dot(908 * v - 454, y(v), 17, color, 5)
      })
      const u = fract(p / turn + i * 0.16)
      const x = 908 * u - 454

      dot(x, y(u), 23, ball(x, y(u), 23, white, color, dark))
    })

    for (const side of [-1, 1]) {
      dot(454 * side, 0, 52, ink)
      line(454 * side - 18, 0, 454 * side + 18, 0, 6, bg)
      line(454 * side, -18, 454 * side, 18, 6, bg)
    }
  },
  scan({ p, field, box, at, light, tone, ink, a, b, halo }) {
    const x0 = 432 * sin(p)

    field(35, 16, (x, y, i, j) => {
      const v = seed(i + j * 35)

      if (v > 0.29) {
        const glow = Math.exp(-((x - x0) ** 2) / 8606)

        box(0.89 * x, 0.77 * y, 5 + 17 * glow, v * 19 + 6, mix(tone(v), i % 3 ? a : b, glow), 3)
      }
    })

    for (const s of [-1, 1]) {
      for (const r of [-1, 1]) {
        at(s * 483, r * 262, 0, () => {
          box(-28 * s, 0, 64, 9, ink)
          box(0, -28 * r, 9, 64, ink)
        })
      }
    }

    each(6, (i) => halo(x0, -200 + i * 80, 110, a + '55'))
    box(x0, 0, 17, 556, a, 9)
    box(x0, 0, 5, 556, light)
  },
} satisfies Collection
