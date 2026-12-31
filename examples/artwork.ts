// Original drawings for the fictional demo. A name here can be used as a card's "art".
import { tools, each, turn, seed, fract, type Brushes } from '../src/paint.ts'
import { mix } from '../src/themes.ts'
import type { Artwork } from '../src/types.ts'

const { sin, cos } = Math

export default {
  radio(frame, lettering?: Brushes['label']) {
    const {
      at,
      p,
      a,
      b,
      white,
      light,
      ink,
      dark,
      box,
      dot,
      oval,
      line,
      ticks,
      label: defaultLabel,
      ramp,
      foot,
      gleam,
      trace,
    } = tools(frame)
    const label = lettering ?? defaultLabel
    // The sound radiates behind the set. The indicator and tuning knob move together.
    const tuning = sin(p * 2) * 0.34 + sin(p) * 0.65

    for (const s of [-1, 1]) {
      each(6, (i) => {
        const r = 80 + 33 * i + 17 * sin(p * 4 - i)

        oval(s * 281, -6, r * 0.78, r, ink, 6)
      })
    }

    foot(0, 256, 436, 62)
    at(0, 0, -0.076 + 0.037 * sin(p), () => {
      box(0, -182, 585, 157, dark, 33, 27)
      box(0, -182, 585, 157, light, 33, 9)
      box(0, -256, 409, 42, dark, 15)
      each(46, (i) => box(8 * i - 180, -259, 3, 33, '#49362e', 1))

      for (const s of [-1, 1]) {
        box(s * 267, 212, 90, 54, dark, 13)
        box(s * 172, -204, 69, 32, dark, 7)
      }

      box(0, 28, 773, 414, dark, 72)
      box(0, 12, 773, 414, ramp(0, -196, 0, 220, light, a, b), 72)
      box(0, 12, 754, 392, mix(a, white, 0.4), 64, 4)
      box(0, 12, 739, 377, a, 56)
      // Perforated grille
      dot(-164, 9, 179, b)
      dot(-164, 12, 175, light)
      dot(-164, 10, 170, dark)
      dot(-164, 10, 163, ramp(-302, -91, -15, 137, '#40352d', '#1b1514', '#4e372b'))

      for (let j = -13; j <= 13; j++) {
        for (let i = -13; i <= 13; i++) {
          const x = i * 12 + (j % 2) * 6
          const y = j * 11

          if (x * x + y * y > 154 * 154) {
            continue
          }

          dot(x - 164, y + 11, 4.2, '#725545')
          dot(x - 164, y + 9, 4.2, '#0e0b0a')
        }
      }

      box(-164, 9, 131, 44, dark, 22)
      label('RADIO', -164, 8, 27, light)
      // Glass scale
      box(186, -74, 303, 116, b, 19)
      box(186, -78, 303, 116, dark, 19)
      box(186, -78, 276, 88, ramp(0, -121, 0, -35, white, light), 11)
      each(41, (i) => {
        const x = 66 + i * 6

        line(x, -112, x, i % 10 ? -98 : -89, 2, dark)
        if (i % 10 === 0) {
          label(String(88 + i / 2), x, -67, 17, dark)
        }
      })
      box(186 + tuning * 114, -78, 5, 85, a)
      at(141, 77, 0, () => {
        dot(0, 7, 93, b)
        dot(0, 0, 92, dark)
        ticks(88, 60, 11, 2, white)
        dot(0, 0, 71, ramp(-62, -60, 66, 54, white, '#8e7357', white, '#a78567'))
        dot(0, 0, 54, dark, 2)
        at(0, 0, 1.81 * tuning, () => box(0, -48, 8, 31, a, 3))
      })
      each(3, (i) => {
        box(289, 17 + i * 51, 81, 39, dark, 9)
        box(289, 13 + i * 51, 71, 30, i === 1 ? light : white, 6)
        trace(6, (u) => [269 + 40 * u, 13 + i * 51 + 4 * cos(2 * turn * u)], dark, 2)
      })
    })
    gleam(-397, -166, 26 + 13 * cos(3 * p), white)
    gleam(343, 140, 26 + 9 * sin(2 * p), white)
  },

  nightDrive(frame) {
    const { t, p, at, box, dot, halo, path, line, foot, light, a, b, white, bg, dark, ramp } =
      tools(frame)
    const sun = 107 * sin(p)

    halo(sun, -69, 246, b + 'a8')
    each(77, (i) =>
      dot(1060 * seed(i) - 530, -310 + 308 * seed(i + 100), 1.2 + seed(i) * 1.8, light),
    )
    dot(sun, -67, 191, ramp(0, -250, 0, 100, light, b, a))
    each(12, (i) => box(sun, -120 + i * 18, 391, 2 + i * 0.85, bg))
    // Two city layers at different depths.
    each(2, (d) =>
      each(43, (i) => {
        const x = 1204 * fract(i / 43 - t * (d + 1) * 0.08) - 602
        const h = 32 + (48 + Math.abs(x) * 0.39) * seed(i + 71 * d)
        const w = d ? 43 : 32

        box(x, 69 - h / 2, w, h, d ? dark : mix(bg, b, 0.34))
        if (i % 3 === 0) {
          line(x, 73 - h, x, 41 - h, 3, dark)
        }

        if (d) {
          each(Math.floor(h / 13), (j) => {
            if (seed(i * 9 + j) > 0.53) {
              box(x - 9, 83 - h + j * 12, 8, 4, a)
            }
          })
        }
      }),
    )
    box(0, 185, 1080, 271, ramp(0, 48, 0, 320, bg, dark))
    each(23, (i) => line(0, 46, (i - 11) * 126, 325, 2, b))
    each(13, (i) => {
      const k = fract(i / 13 + t)
      const y = 49 + 273 * k * k

      line(-540, y, 540, y, 1 + 3 * k, b)
    })
    path(
      [
        [-91, 47],
        [91, 47],
        [524, 326],
        [-524, 326],
      ],
      dark,
    )

    for (const s of [-1, 1]) {
      line(s * 91, 47, s * 524, 326, 7, light)
      each(7, (i) => {
        const k = fract(i / 7 + 2 * t) ** 2

        line(s * (62 + 264 * k), 50 + 268 * k, s * (62 + 305 * k), 50 + 310 * k, 1 + 10 * k, white)
      })
    }

    // A little coupe, seen from behind.
    at(56 * sin(p * 2), 177 + 2 * cos(16 * p), -0.035 * cos(2 * p), () => {
      foot(0, 76, 290, 38)

      for (const s of [-1, 1]) {
        box(s * 152, 53, 54, 63, dark, 10)
      }

      path(
        [
          [-193, 47],
          [-196, -22],
          [-144, -39],
          [-96, -98],
          [96, -98],
          [144, -39],
          [196, -22],
          [193, 47],
          [148, 62],
          [-148, 62],
        ],
        ramp(0, -103, 0, 63, light, a, b, dark),
      )
      path(
        [
          [-128, -39],
          [-91, -89],
          [91, -89],
          [128, -39],
        ],
        bg,
      )
      each(5, (j) => line(-95 - 6 * j, -82 + 9 * j, 95 + 6 * j, -82 + 9 * j, 4, a))
      box(0, -2, 370, 42, dark, 9)
      box(0, 39, 65, 21, light, 3)

      for (const s of [-1, 1]) {
        box(123 * s, -4, 102, 18, b, 5)
        halo(123 * s, 0, 92, b + '92')
        box(123 * s, -4, 94, 5, light)
        box(s * 136, 48, 45, 11, dark, 4)
      }
    })
  },

  // Pure Canvas works too. These are flowing contour lines, drawn afresh at every time step.
  contours({ ctx, colors, t }) {
    const p = t * turn

    for (let i = 0; i < 60; i++) {
      const v = i / 59

      ctx.beginPath()

      for (let x = -540; x <= 540; x += 6) {
        const y =
          162 * (2 * v - 1) +
          87 * Math.sin(x * 0.006 + v * 5 + p) +
          58 * Math.cos(x * 0.011 - v * 3 - p * 2)

        ctx.lineTo(x, y)
      }

      ctx.strokeStyle = i % 8 === 0 ? colors.highlight : mix(colors.primary, colors.ink, v)
      ctx.lineWidth = i % 8 === 0 ? 6 : 3
      ctx.stroke()
    }
  },
} satisfies Artwork
