import { each, turn, seed, fract } from './paint.ts'
import type { Collection, Point } from './paint.ts'
import { mix } from './themes.ts'

const { cos, sin, PI, sqrt } = Math

export const nature = {
  helix({ p, line, dot, ball, a, b, white, dark, tone }) {
    each(48, (i) => {
      const x = i * 21 - 493
      const y = 224 * cos(i * 0.19 + p * 2)

      line(x, -y, x, y, 4, tone(0.4))

      for (const s of [-1, 1]) {
        const r = 13 + s * 6 * sin(i * 0.19 + p * 2)

        dot(x, s * y, r, ball(x, s * y, r, white, s > 0 ? a : b, dark))
      }
    })
  },
  bloom({ p, at, oval, dot, light, dark, white, ink, a, b, ball, ramp, c }) {
    for (const i of [-1, 1, 0]) {
      at(i * 334, 19 + i * 67 + 23 * cos(p + i), p * (i === 0 ? 1 : -1) * 0.18, () => {
        const r = i === 0 ? 242 : 161
        const color = i === 0 ? a : i < 0 ? ink : b
        const petals = i === 0 ? 13 : 9

        each(petals, (j, u) =>
          at(0, 0, u * turn, () => {
            const k = r * (1 + 0.08 * cos(p * 2 + j))
            const h = 0.29 * r
            const g = ramp(0, 0, k, h, dark, color, color, light)

            c.beginPath()
            c.moveTo(0, 0)
            c.bezierCurveTo(k * 0.6, -h, k * 1.1, -h * 1.32, k, 0)
            c.bezierCurveTo(k * 0.9, h, k * 0.6, h * 1.2, 0, 0)
            c.fillStyle = g
            c.fill()
            each(5, (m) =>
              oval(k * 0.58, (m - 2) * h * 0.19, k * 0.27, 1.3, white + '77', 0, (m - 2) * 0.08),
            )
          }),
        )
        dot(0, 0, r * 0.31, ball(0, 0, r * 0.32, light, b, dark))
        each(83, (k) =>
          dot(0.029 * r * sqrt(k) * cos(k * 2.4), 0.029 * r * sqrt(k) * sin(k * 2.4), 2.6, light),
        )
      })
    }
  },
  eclipse({ p, dot, halo, ticks, gleam, ball, light, b, a, dark, white, ink }) {
    each(68, (i) => dot(seed(i) * 1040 - 520, seed(i + 8) * 600 - 300, 1 + 2 * seed(i + 13), ink))
    ticks(307, 180, 27, 2, ink)
    halo(0, 0, 386, a + 'cc')
    dot(0, 0, 237, ball(0, 0, 237, white, light, a, b))
    const x = 205 * cos(p)
    const y = 51 * sin(p)

    dot(x, y, 209, ball(x + 79, y - 62, 302, mix(dark, b, 0.36), dark, dark))
    dot(x, y, 209, light, 2)
    gleam(x - 208 * cos(p), y - 209 * sin(p), 28 + 12 * sin(2 * p))
    gleam(354, -150, 22, ink)
    gleam(-334, 160, 29, ink)
  },
  tides({ p, trace, a, b, ink, bg, light }) {
    each(52, (i) => {
      const color = i < 26 ? mix(a, ink, i / 26) : mix(b, light, (i - 26) / 25)
      const h = (u: number) => i * 9 - 225 + 92 * sin(9 * u + i * 0.117 + p) + 46 * cos(14 * u - p)

      trace(90, (u) => [1080 * u - 540, h(u)], bg, 12)
      trace(90, (u) => [1080 * u - 540, h(u)], color, i % 7 ? 5 : 10)
    })
  },
  peaks({ t, p, at, path, line, dot, halo, a, b, light, dark, white, bg, ramp }) {
    const sunX = 265 - 530 * t

    halo(sunX, -132, 188, light + 'bb')
    dot(sunX, -121, 131, ramp(0, -242, 0, 4, light, a))
    each(5, (i) => line(sunX - 134, -112 + 19 * i, sunX + 134, -112 + 19 * i, 2 + i, bg))
    each(5, (i) => {
      const height = (u: number) =>
        i * 89 -
        108 +
        69 * sin(9 * u + t * i * 1.35) +
        34 * cos(22 * u + i + t * 4) +
        13 * sin(42 * u + t * i * 3)
      const points: Point[] = Array.from({ length: 138 }, (_, j) => [j * 8 - 548, height(j / 137)])
      const tone = mix(b, dark, i / 4)

      path(
        [...points, [548, 324], [-548, 324]],
        ramp(0, i * 89 - 192, 0, i * 89 + 89, mix(tone, a, 0.36), tone),
      )
      path(points, light + '90', 2)
      if (i === 3) {
        each(116, (j) => {
          const x = fract(j / 116 - t * 0.16)
          const y = height(x)
          const w = 4 + seed(j) * 13
          const u = x * 1096 - 548

          path(
            [
              [u - w, y + 16],
              [u, y - w * 3],
              [u + w, y + 16],
            ],
            mix(tone, a, 0.36),
          )
        })
      }
    })
    each(4, (i) =>
      at(184 + i * 40 - 104 * t, -163 + 22 * sin(p + i), 0.16, () => {
        const h = 14 * cos(3 * p + i)

        path(
          [
            [-19, h],
            [0, 0],
            [19, h],
          ],
          mix(white, dark, 0.8),
          4,
        )
      }),
    )
  },
  rain({ t, at, line, dot, light, a, ink, oval, ramp }) {
    each(84, (i) => {
      const y = fract(t * (1 + seed(i) * 3) + seed(i + 53)) * 715 - 461
      const x = seed(i) * 1220 - 610 - y * 0.3
      const width = 2 + 10 * seed(i + 19)

      at(x, y, 0.29, () => {
        line(0, 0, 0, 86, width, ramp(0, 0, 0, 86, ink + '00', i % 3 ? a : ink))
        dot(0, 86, width * 0.7, light)
      })
    })
    each(19, (i) => {
      const k = fract(seed(i) + t * 3)

      oval(950 * seed(i + 40) - 475, 182 + 103 * seed(i + 62), k * 96, k * 18, ink, 4 * (1 - k))
    })
  },
  warp({ p, t, at, line, dot, ink, a, b, light, halo }) {
    halo(0, 0, 311, b + '55')
    at(0, 0, p * 0.12, () =>
      each(240, (i) => {
        const k = fract(seed(i) * 2 + t * 2)
        const x = 732 * cos(i * 2.4)
        const y = 490 * sin(i * 2.4)
        const r = 0.07 + k * k
        const col = i % 4 ? ink : a

        line(x * r, y * r, x * r * (1 - k * 0.56), y * r * (1 - k * 0.56), 1 + 8 * k, col)
        dot(x * r, y * r, 7 * k, light)
      }),
    )
  },
  globe({ p, c, at, dot, oval, ball, white, dark, a, b, light, ink, gleam }) {
    const angle = -0.36

    oval(0, 0, 478, 116, ink, 8, angle)
    dot(0, 0, 263, ball(0, 0, 263, light, a, b, dark))
    at(0, 0, 0.24, () => {
      c.beginPath()
      c.arc(0, 0, 262, 0, turn)
      c.clip()
      each(28, (i) => {
        const v = (i / 27) * 2 - 1
        const y = 262 * v
        const r = sqrt(1 - v * v) * 262

        each(64, (j) => {
          const q = (turn * j) / 64 + p

          if (cos(q) > 0) {
            const x = r * sin(q)
            const h = sin(q * 4 - p * 4 + v * 5) + cos(v * 9 + p - q) + sin(19 * v + q * 7 - p * 7)

            dot(x, y, 1 + (h > 0 ? 7 : 2) * cos(q), h > 0 ? dark : white + '96')
          }
        })
      })
    })
    c.beginPath()
    c.ellipse(0, 0, 478, 116, angle, 0, PI)
    c.strokeStyle = ink
    c.lineWidth = 8
    c.stroke()
    const x = 478 * cos(p) * cos(angle) - 116 * sin(p) * sin(angle)
    const y = 478 * cos(p) * sin(angle) + 116 * sin(p) * cos(angle)

    if (sin(p) > 0 || Math.hypot(x, y) > 263) {
      dot(x, y, 38, ball(x, y, 38, white, light, b, dark))
    }

    gleam(331, -207, 25, ink)
    gleam(-356, -81, 14, ink)
  },
  flock({ p, at, path, ramp, a, b, ink, light, halo, dot }) {
    halo(101, -63, 273, light + '77')
    dot(101, -63, 174, ramp(101, -236, 101, 111, light, b))
    each(32, (i) => {
      const h = 53 * cos(p * 3 + i)

      at(
        908 * seed(i) - 454 + 54 * sin(p),
        414 * seed(i + 39) - 207 + 43 * sin(p + i),
        -0.34,
        () => {
          path(
            [
              [-49, h],
              [-14, -9],
              [0, 0],
              [6, 14],
            ],
            i % 4 ? ink : b,
          )
          path(
            [
              [0, 0],
              [29, h * 0.57],
              [63, h],
              [6, 14],
            ],
            i % 4 ? ink : a,
          )
          path(
            [
              [0, 0],
              [9, 1],
              [6, 27],
            ],
            a,
          )
        },
      )
    })
  },
  vortex({ p, dot, light, a, b, ink }) {
    each(670, (i) => {
      const k = sqrt(i / 670)
      const q = i * 2.39996 + p * (1 - k * 0.75)
      const r = 22 + k * 354

      dot(
        1.38 * r * cos(q),
        0.81 * r * sin(q),
        2 + 10 * k,
        i % 5 ? mix(ink, a, k) : mix(light, b, k),
      )
    })
  },
} satisfies Collection
