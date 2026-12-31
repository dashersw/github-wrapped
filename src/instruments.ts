import { each, turn, seed, fract } from './paint.ts'
import type { Collection, Brushes } from './paint.ts'
import { mix } from './themes.ts'

const { sin, cos, PI } = Math

function driver({ dot, ball, ramp, dark, white, a, light, ticks, at, p }: Brushes, r: number) {
  dot(0, 0, r, dark)
  dot(0, 0, r - 4, ramp(-r, -r, r, r, white, '#363431', dark, '#777571'))
  dot(0, 0, r - 9, dark)
  ticks(r - 13, 90, 8, 2, '#645f58')
  dot(0, 0, r * 0.79, ball(0, 0, r * 0.82, dark, '#46423f', dark))
  dot(0, 0, r * 0.72, ball(0, 0, r * 0.8, '#5d5853', dark, '#4e4b46'))
  each(4, (i) => dot(0, 0, r * (0.39 + i * 0.08), '#151311', 2))
  const pulse = r * (0.37 + 0.037 * sin(p * 6))

  dot(0, 0, pulse, ball(0, 0, pulse, light, a, dark))
  each(6, (_, u) => at(0, 0, turn * u + PI / 6, () => dot(r - 17, 0, 4, dark)))
}

export const instruments = {
  vinyl({
    at,
    foot,
    path,
    ramp,
    dot,
    oval,
    box,
    p,
    white,
    light,
    a,
    b,
    dark,
    gleam,
    ticks,
    label,
    c,
  }) {
    foot(0, 257, 504, 60)
    at(-132, 0, -0.12, () => {
      box(0, 12, 513, 516, dark, 9)
      box(0, 0, 513, 516, ramp(0, -259, 0, 260, a, b), 9)
      each(15, (i) => oval(-56, 24, 57 + i * 9, 205, light, 4, 0.36 * sin(p + i * 0.09)))
      box(-190, -205, 88, 36, dark, 18)
      label('LP • 01', -190, -204, 16, white)
    })
    at(137 + 22 * sin(p), 0, 0, () => {
      dot(9, 8, 282, dark + '60')
      dot(0, 0, 280, dark)
      const g = c.createConicGradient(0.25 + 0.21 * sin(p), 0, 0)

      ;[dark, '#262425', '#696563', '#231e20', dark, '#383532', '#141112', '#5f5a56', dark].forEach(
        (v, i) => g.addColorStop(i / 8, v),
      )
      dot(0, 0, 275, g)
      each(40, (i) => dot(0, 0, 110 + i * 4, dark, i % 9 ? 1 : 3))
      dot(0, 0, 105, a)
      at(0, 0, p * 2, () => {
        ticks(94, 60, 8, 2, dark)
        path(
          [
            [-80, -14],
            [80, -14],
            [60, -51],
            [-60, -51],
          ],
          light,
        )
        label('STEREO', 0, -32, 21, dark)
        label('33 ⅓', 0, 48, 21, dark)
      })
      dot(0, 0, 12, dark)
      dot(-2, -3, 6, white)
    })
    gleam(351, -181, 37 + 10 * sin(p))
  },
  mixer({ box, line, dot, label, ramp, p, dark, light, white, a, b, foot }) {
    foot(0, 260, 540, 70)
    box(0, 12, 952, 538, dark, 34)
    box(0, 0, 948, 537, ramp(0, -262, 0, 280, '#514f49', '#211f1e'), 34)
    each(9, (i) => {
      const x = (i - 4) * 100
      const y = 135 * sin(2 * p + i * 0.63)
      const color = i % 3 === 0 ? a : i % 3 === 1 ? light : b

      box(x, 0, 90, 496, dark, 11)
      each(25, (j) =>
        line(x - 32, 146 - j * 12, x - (j % 4 ? 25 : 17), 146 - j * 12, 2, white + '85'),
      )
      each(23, (j) => box(x + 30, 144 - j * 13, 8, 8, 144 - j * 13 > y ? color : '#353330', 2))
      box(x, 0, 9, 338, '#060605', 4)
      dot(x, -201, 19, color)
      dot(x, -201, 10, dark)
      box(x, y + 8, 55, 78, '#090807', 6)
      box(
        x,
        y,
        55,
        74,
        ramp(0, y - 37, 0, y + 37, white, '#b9b3ac', '#79746e', white, '#99918a'),
        5,
      )
      box(x, y, 55, 10, dark)
      label(String(i + 1).padStart(2, '0'), x, 207, 21, white)
    })
  },
  scope({ box, line, dot, trace, p, light, dark, white, a, b, halo, at, ramp, label }) {
    box(0, 0, 960, 546, dark, 65)
    box(0, 0, 944, 530, ramp(0, -265, 0, 265, '#34362f', '#151716'), 60)
    box(-74, 0, 754, 480, '#0c100e', 45)
    each(13, (i) => line(-397 + i * 54, -213, -397 + i * 54, 213, 1, '#76967777'))
    each(9, (i) => line(-404, i * 52 - 208, 257, i * 52 - 208, 1, '#76967777'))
    halo(-74, 0, 287, a + '42')
    each(12, (i) =>
      trace(
        320,
        (u) => [-74 + 298 * sin(u * turn * 3 + p - i * 0.014), 183 * cos(u * turn * 2 + i * 0.024)],
        i === 11 ? light : a + '65',
        i === 11 ? 5 : 3,
      ),
    )
    each(3, (i) =>
      at(384, i * 148 - 142, p * 0.5 + i, () => {
        dot(0, 0, 56, dark)
        dot(0, 0, 46, ramp(-40, -20, 40, 30, white, '#706e69'))
        line(0, -43, 0, -17, 7, dark)
      }),
    )
    label('A / B', 384, 227, 21, b)
  },
  cassette({
    at,
    box,
    line,
    dot,
    oval,
    ramp,
    label,
    ticks,
    p,
    white,
    a,
    b,
    light,
    dark,
    foot,
    gleam,
  }) {
    foot(0, 260, 500, 78)
    at(0, -6, -0.085 + 0.045 * sin(p), () => {
      box(0, 15, 868, 516, dark, 41)
      box(0, 0, 868, 516, ramp(0, -258, 0, 258, '#534d49', dark), 41)
      box(0, 0, 848, 493, dark, 33, 3)
      box(0, -33, 786, 352, white, 23)
      each(5, (i) => box(0, 44 + 21 * i, 786, 22, [a, a, b, b, light][i]))
      box(-318, -146, 76, 76, dark, 9)
      label('A', -318, -145, 53, white)
      label('STEREO   /   HIGH BIAS', -44, -147, 26, dark)
      label('C–90', 298, -145, 42, dark)
      box(0, 1, 599, 180, dark, 90)
      box(0, 1, 226, 104, '#7d7165', 9)
      each(9, (i) => line(i * 20 - 80, -50, i * 20 - 80, i % 4 ? -36 : -23, 3, white))

      for (const s of [-1, 1]) {
        at(s * 205, 0, p * 3, () => {
          dot(0, 0, 79, '#433c35')
          ticks(76, 48, 9, 2, white)
          dot(0, 0, 62, white)
          dot(0, 0, 46, dark)
          each(6, (_, u) => at(0, 0, u * turn, () => box(43, 0, 23, 14, white, 2)))
        })

        for (const y of [-223, 223]) {
          dot(s * 401, y, 13, '#98908b')
          line(s * 401 - 5, y - 5, s * 401 + 5, y + 5, 4, dark)
        }

        dot(215 * s, 211, 21, '#635e57')
        dot(215 * s, 211, 15, dark)
        oval(116 * s, 194, 16, 23, '#0a0909')
      }

      each(26, (i) => box((i - 12.5) * 6, 207, 3, 55, '#48443f'))
      gleam(-372, 115, 23 + 10 * cos(p))
    })
  },
  strings({ at, box, line, dot, trace, p, ramp, a, b, light, dark, white }) {
    at(0, 0, -0.12, () => {
      box(0, 0, 1250, 466, ramp(0, -226, 0, 240, '#5e3421', '#241510', '#563627'), 12)

      for (const s of [-1, 1]) {
        box(0, 226 * s, 1250, 9, light)
      }

      each(9, (i) => {
        const x = -510 + i * 151 - i * i * 3

        box(x, 0, 13, 446, ramp(x - 7, 0, x + 6, 0, dark, white, '#807870'))
        if (i % 2) {
          dot(x + 56, 0, 21, white)
        }
      })
      each(6, (i) => {
        const y = i * 73 - 182
        const v = p * 4 - i * 0.64
        const point = (u: number): [number, number] => [
          1260 * u - 630,
          y + 31 * sin(v) * sin(u * PI) * sin(u * PI * 5),
        ]

        trace(
          120,
          (u) => {
            const [x, v] = point(u)

            return [x, v + 6]
          },
          dark,
          12 - i,
        )
        trace(120, point, i % 2 ? light : white, 9 - i)
        const [x, h] = point(0.5 + 0.32 * sin(p + i))

        line(x - 22, h, x + 22, h, 21, i % 2 ? a : b)
      })
    })
  },
  keys({ at, box, line, p, a, b, white, dark, ramp, foot }) {
    foot(0, 230, 500, 88)
    at(0, -16, -0.09, () => {
      box(0, 0, 978, 456, dark, 22)
      each(14, (i) => {
        const x = i * 68 - 442
        const v = Math.pow(0.5 + 0.5 * cos(p * 3 - i), 5)

        box(x, 26, 65, 382, '#a19387', 7)
        box(x, 12 + v * 9, 65, 379, ramp(0, -185, 0, 185, '#a59482', white, mix(white, a, v)), 7)
        line(x - 26, 181 + v * 9, x + 27, 181 + v * 9, 3, white)
      })
      each(13, (i) => {
        if (![2, 6].includes(i % 7)) {
          const x = i * 68 - 408

          box(x, -65, 46, 242, dark, 8)
          box(x, -77, 36, 195, ramp(x - 18, 0, x + 18, 0, '#44413b', dark, '#151412'), 6)
          box(x, 33, 32, 12, '#504b4a', 4)
        }
      })
      box(0, -194, 947, 8, b)
    })
  },
  sonar({ at, oval, ticks, p, dot, line, a, light, b, tone, ink, halo }) {
    each(6, (i) => oval(0, 0, 48 + i * 46, 48 + i * 46, tone(0.4), 2))
    ticks(304, 144, 26, 3, ink)

    for (const s of [-1, 1]) {
      each(8, (i) => line(340 * s, 44 * i - 154, 470 * s, 44 * i - 154, 4, tone(0.45)))
    }

    each(18, (i) => {
      const q = seed(i) * turn
      const r = 62 + 200 * seed(i + 40)
      const x = r * cos(q)
      const y = r * sin(q)
      const intensity = 1 - fract((2 * p) / turn - q / turn)

      halo(x, y, 50 * intensity + 1, a + 'bb')
      dot(x, y, 4 + 10 * intensity, i % 3 ? ink : b)
    })
    at(0, 0, p * 2, () => {
      each(50, (i) =>
        line(0, 0, 273 * cos(i / 44), -273 * sin(i / 44), 6, mix(a, tone(0.12), i / 50) + '77'),
      )
      line(0, 0, 282, 0, 6, light)
    })
  },
  drums(s) {
    const { p, at, dot, line, dark, light, box, foot } = s

    foot(0, 261, 477, 68)
    each(4, (i) => at([-349, 340, -205, 201][i], [-100, -100, 84, 84][i], 0, () => driver(s, 143)))
    at(0, -53, 0, () => driver(s, 208))

    for (const sign of [-1, 1]) {
      const y = 40 + 70 * sin(4 * p + sign)

      line(343 * sign, 258, 54 * sign, y, 18, dark)
      line(343 * sign, 252, 54 * sign, y - 6, 13, light)
      dot(54 * sign, y - 6, 15, light)
      box(320 * sign, 253, 26, 10, dark)
    }
  },
  sequencer({ field, box, t, a, b, light, white, dark, halo, ramp }) {
    box(0, 0, 990, 524, ramp(0, -262, 0, 262, '#474440', dark), 36)
    field(16, 8, (x, y, i, j) => {
      const on = seed(i + j * 16) > 0.65
      const k = fract(t * 2 - i / 16)
      const col = [a, b, light, white][Math.floor(j / 2)]
      const key = on ? col : k < 0.06 ? white : '#4a4946'

      x *= 0.875
      y *= 0.74
      box(x, y, 54, 54, dark, 10)
      box(x, y - 2, 49, 47, ramp(x, y - 24, x, y + 22, mix(key, white, 0.24), key), 7)
      if (on && k < 0.2) {
        halo(x, y, 80, col + 'aa')
      }

      box(x, y + 12, 14, 4, dark, 2)
    })
  },
  horns(s) {
    const { at, box, foot, p, trace, a, b } = s

    each(9, (i) =>
      trace(
        55,
        (u) => [u * 410 - 205, (140 - i * 7) * sin(11 * u + p * 2 + i * 0.23) * sin(u * PI)],
        i % 2 ? a : b,
        5,
      ),
    )

    for (const sign of [-1, 1]) {
      foot(336 * sign, 270, 205, 43)
      at(336 * sign, 0, 0, () => {
        box(0, 0, 337, 545, s.dark, 31)
        box(0, 0, 322, 529, s.ramp(0, -266, 0, 266, '#635956', '#282421'), 23)
        at(0, -146, 0, () => driver(s, 102))
        at(0, 102, 0, () => driver(s, 148))
      })
    }
  },
} satisfies Collection
