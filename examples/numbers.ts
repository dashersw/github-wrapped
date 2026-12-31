// Side B. Print the actual year onto six different objects. The opening
// and first shot share the same instrument. The last shot closes the sleeve.
import { Path2D, type SKRSContext2D } from '@napi-rs/canvas'
import type { Story } from '../src/director.ts'
import { face } from '../src/faces.ts'
import { folio, liveArea } from '../src/folio.ts'
import { keyframes } from '../src/keyframes.ts'
import { sequence, type ShotFrame } from '../src/sequence.ts'
import { drawText } from '../src/typography.ts'
import { tape } from './tape.ts'

type Pen = SKRSContext2D

type Cut = Parameters<typeof face>[0]

type Tone = Pen['fillStyle']

const pitch = '#221423'
const cream = '#fff1cf'
const pink = '#ff99bd'
const lemon = '#edff55'
const red = '#ff5127'
const oak = '#591636'
const fir = '#0a372a'
const gold = '#ffbc37'
const mint = '#a4f6c2'
const turn = Math.PI * 2

function smooth(t: number, start: number, stop: number) {
  const u = Math.min(1, Math.max(0, (t - start) / (stop - start)))

  return u * u * (3 - 2 * u)
}

function box(c: Pen, x: number, y: number, w: number, h: number, tone: Tone, r = 0) {
  c.fillStyle = tone
  if (!r) {
    c.fillRect(x, y, w, h)

    return
  }

  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

function oval(c: Pen, x: number, y: number, rx: number, ry: number, tone: Tone, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, turn)
  c.fillStyle = tone
  c.fill()
}

function disk(c: Pen, x: number, y: number, r: number, tone: Tone) {
  oval(c, x, y, r, r, tone)
}

function shape(c: Pen, path: string, tone: Tone, line?: number) {
  const p = new Path2D(path)

  if (line) {
    c.strokeStyle = tone
    c.lineWidth = line
    c.stroke(p)
  } else {
    c.fillStyle = tone
    c.fill(p)
  }
}

function pivot(c: Pen, x: number, y: number, r: number, draw: () => void) {
  c.save()
  c.translate(x, y)
  c.rotate(r)
  draw()
  c.restore()
}

function word(
  c: Pen,
  s: string | string[],
  x: number,
  y: number,
  size: number,
  width: number,
  cut: Cut,
  tone: Tone,
  align: 'left' | 'right' | 'center' = 'center',
) {
  return drawText(c, s, x, y, {
    align,
    size,
    maxWidth: width,
    face: face(cut),
    color: tone,
    tracking: cut.startsWith('inter') ? -0.037 : -0.009,
    gap: 0.075,
  })
}

function sparkle(c: Pen, x: number, y: number, r: number, tone: Tone) {
  if (r < 0.1) {
    return
  }

  pivot(c, x, y, 0, () => {
    c.scale(r, r)
    shape(c, 'M-1 0Q-.08 -.08 0 -1Q.08 -.08 1 0Q.08 .08 0 1Q-.08 .08 -1 0', tone)
  })
}

// A two-speed Bakelite radio. The hour histogram runs along the tuning glass.
// The tick under the pointer is the actual busiest hour.
function wireless(
  c: Pen,
  x: number,
  y: number,
  k: number,
  station: number,
  bars: readonly number[],
  t: number,
) {
  pivot(c, x, y, 0, () => {
    c.scale(k, k)
    box(c, -427, 284, 100, 60, pitch, 15)
    box(c, 327, 284, 100, 60, pitch, 15)
    box(c, -496, -304, 1024, 654, pitch, 92)
    box(c, -512, -326, 1024, 649, pitch, 90)
    box(c, -502, -316, 1004, 630, red, 81)
    box(c, -488, -303, 976, 602, cream, 71)
    box(c, -482, -296, 964, 597, red, 66)
    box(c, -468, -268, 936, 549, oak, 58)
    box(c, -459, -269, 918, 537, pitch, 51)

    for (const [r, tone] of [
      [245, cream],
      [235, oak],
      [226, pitch],
      [216, gold],
      [211, pitch],
    ] as const) {
      disk(c, -194, 0, r, tone)
    }

    for (let i = -21; i <= 21; i++) {
      const v = i * 9.5
      const span = Math.sqrt(202 ** 2 - v * v)

      box(c, -194 - span, v - 3, span * 2, 5.4, cream, 2.7)
    }

    for (const [r, tone] of [
      [132, red],
      [124, pitch],
      [113, red],
    ] as const) {
      disk(c, -194, 0, r, tone)
    }

    for (let j = 0; j < 21; j++) {
      const h = 12 + Math.sin(j * 0.5 + t * 18) ** 4 * 78

      box(c, -196 + (j - 10) * 8, -h * 0.5, 4, h, cream)
    }

    box(c, 63, -223, 373, 209, cream, 28)
    box(c, 69, -216, 361, 195, pitch, 24)
    box(c, 77, -207, 345, 178, gold, 19)
    box(c, 85, -200, 328, 163, cream, 17)
    word(c, 'PEAK HOUR', 249, -175, 27, 246, 'spaceMono', pitch)
    const peak = Math.max(1, ...bars)

    for (const [i, n] of bars.entries()) {
      const x = 103 + i * 12.7
      const h = ((81 * n) / peak) * smooth(t, 0.1 + i * 0.012, 0.47 + i * 0.012)

      box(c, x - 4, -75 - h, 8, h, n === peak ? red : pitch)
      box(c, x - 1, -67, 2, i % 6 === 0 ? 20 : 9, pitch)
    }

    const pointer = 103 + station * 12.7

    box(c, pointer - 4, -154, 8, 112, red, 4)
    disk(c, pointer, -43, 10, red)
    shape(c, 'M97 -197H197L104 -42H90V-181Z M214 -197H237L146 -42H128Z', '#ffffff41')

    for (let j = 0; j < 2; j++) {
      const dx = 153 + j * 194

      pivot(c, dx, 122, 0, () => {
        for (let i = 0; i < 33; i++) {
          pivot(c, 0, 0, (i - 16) * 0.153, () => box(c, -1.7, -106, 3.4, i % 4 ? 8 : 17, cream))
        }

        disk(c, 0, 0, 84, cream)
        disk(c, 0, 0, 75, pitch)
        const dial = c.createLinearGradient(-53, -63, 46, 57)

        for (const [p, tone] of [
          [0, '#9b795a'],
          [0.29, cream],
          [0.49, '#fffae9'],
          [0.66, '#dab89b'],
          [1, '#b88361'],
        ] as const) {
          dial.addColorStop(p, tone)
        }

        disk(c, 0, 0, 68, dial)
        disk(c, 0, 0, 56, pitch)
        disk(c, 0, 0, 53, cream)
        pivot(c, 0, 0, j ? -0.9 - 0.45 * Math.cos(8 * t) : (station - 11.5) * 0.177, () =>
          box(c, -6, -64, 12, 39, red, 5),
        )
      })
    }
  })
}

const expose = keyframes(
  [0, 2.39, 540, 796],
  [0.45, 1.55, 424, 847],
  [0.92, 0.94, 540 - 194 * 0.94, 925],
)
const namePlate = keyframes(
  [0.04, 531, 1513, 837, -0.077],
  [0.73, 474, 1479, 757, 0],
  [0.96, 421, 1458, 644, 0],
)
const tune = keyframes([0.02, 6], [0.26, 19], [0.59, 14], [0.88, 0])
const closeUp = keyframes([0.1, 540, 925, 0.94], [0.56, 286, 1168, 1.41], [0.93, 24, 1484, 2.07])
const timeMark = keyframes([0.06, 50, 365, 589], [0.64, 55, 462, 840], [0.9, 57, 514, 956])
const amount = keyframes([0.14, 366, 1487, 573], [0.48, 454, 1583, 748], [0.91, 576, 1589, 852])

function broadcast(s: Story, opening: boolean) {
  const hour = s.facts.find((f) => f.stat === 'hour')!
  const [start, end] = hour.line1.split(' to ')
  const peak = s.stats.hours.indexOf(Math.max(...s.stats.hours))

  return (f: ShotFrame) => {
    const { ctx: c, t, print, height, trackText } = f

    box(c, 0, 0, 1080, height, gold)

    if (opening) {
      const [k, x, y] = expose(t)

      wireless(c, x + 194 * k, y, k, 6, s.stats.hours, 0)
      trackText('headline', () => {
        pivot(c, x, y, -0.185 + 0.185 * smooth(t, 0.1, 0.79), () => {
          disk(c, 0, 0, 132 * k, red)
          disk(c, 0, 0, 124 * k, pitch)
          disk(c, 0, 0, 115 * k, cream)
          word(c, '02', 0, 0, 186 * k, 186 * k, 'anton', pitch)
        })
      })
      const [mx, my, w, r] = namePlate(t)

      trackText('caption', () =>
        pivot(c, mx, my, r, () => {
          box(c, -w / 2 - 36, -164, w + 86, 342, pitch, 8)
          box(c, -w / 2 - 46, -175, w + 87, 343, cream, 8)
          word(c, 'On air', -3, 0, 380, w, 'shrikhand', pitch)
        }),
      )
      sparkle(c, 914, 1462, 91 * smooth(t, 0.5, 0.9), red)

      return
    }

    const [x, y, k] = print ? [540, 689, 0.94] : closeUp(t)
    const [where] = tune(t)
    const station = print ? peak : where + peak * smooth(t, 0.59, 0.88)

    wireless(c, x, y, k, station, s.stats.hours, print ? 1 : t)
    const [tx, ty, w] = print ? [52, 240, 596] : timeMark(t)

    trackText('headline', () => {
      const title = word(c, start, tx, ty, 400, w, 'interTightHeavy', pitch, 'left')

      if (!print) {
        word(
          c,
          'to ' + end,
          tx,
          ty + title.height / 2 + 68,
          85,
          493,
          'dmSerifItalic',
          pitch,
          'left',
        )
      } else {
        word(c, 'to ' + end, 1028, 276, 82, 338, 'dmSerifItalic', pitch, 'right')
      }
    })
    const [mid, base, width] = print ? [540, 1137, 950] : amount(t)

    if (!print) {
      box(c, 0, base - 132, 1080, 350, pitch)

      for (let i = 0; i < 17; i++) {
        box(c, 64 + i * 59, base - 108, 29, 6, red)
      }

      box(c, 57, base + 102, 964, 4, cream)
      if (mid < 454) {
        for (let j = 0; j < 4; j++) {
          sparkle(c, 803 + j * 54, base, 24 * smooth(454 - mid, 0, 85), cream)
        }
      }
    }

    trackText('caption', () =>
      word(c, hour.line2, mid, base, 170, width, 'interTight', print ? pitch : cream),
    )
  }
}

// A full-bleed tear-off page lifts away from the ledger. An actual month of
// dots comes into focus and a red pencil circles the busiest date.
const padPose = keyframes(
  [0.07, 540, 937, 1.12, -0.055],
  [0.57, 479, 852, 0.876, 0.041],
  [0.82, 465, 795, 0.816, 0.054],
)
const centre = keyframes([0.14, -4, 9, 533], [0.54, -172, 10, 428], [0.89, -226, 0, 391])
const stub = keyframes(
  [0.16, 518, 1517, 867, -0.065],
  [0.47, 606, 1439, 680, 0.025],
  [0.8, 663, 1280, 664, 0.055],
  [0.99, 693, 1189, 598, 0.055],
)

function calendar(s: Story) {
  const day = s.facts.find((f) => f.stat === 'day')!
  const [month, d] = day.line1.split(' ')
  const date = new Date(0)
  const peak = s.stats.days.indexOf(Math.max(...s.stats.days))

  date.setUTCFullYear(s.year, 0, 1 + peak)
  const m = date.getUTCMonth()

  date.setUTCDate(1)
  const first = (date.getUTCDay() + 6) % 7

  date.setUTCMonth(m + 1, 0)
  const count = date.getUTCDate()
  const from = peak - Number(d) + 1
  const days = s.stats.days.slice(from, from + count)

  return (f: ShotFrame) => {
    const { ctx: c, t, print, height, trackText } = f
    const [x, y, k, r] = print ? [468, 598, 0.731, 0.049] : padPose(t)
    const [dx, dy, size] = print ? [-222, 2, 388] : centre(t)
    const [cx, cy, w, slant] = print ? [656, 945, 602, 0.049] : stub(t)
    const circle = print ? 1 : smooth(t, 0.69, 0.97)

    box(c, 0, 0, 1080, height, pink)

    for (let i = 0; i < 60; i++) {
      pivot(c, 824, height * 0.33, (i * turn) / 60, () => shape(c, 'M0 0L1752 -39V41Z', red))
    }

    pivot(c, x, y, r, () => {
      c.scale(k, k)
      box(c, -443, -563, 964, 1207, pitch, 58)

      for (let i = 5; i >= 0; i--) {
        box(c, -472 + i * 6, -602 + i * 13, 940, 1207, pitch, 43)
        box(c, -466 + i * 6, -596 + i * 13, 928, 1195, cream, 37)
      }

      box(c, -466, -596, 932, 173, pitch, 37)
      box(c, -466, -502, 932, 88, pitch)

      for (let j = 0; j < 10; j++) {
        const l = -399 + j * 88

        disk(c, l, -529, 35, cream)
        box(c, l - 17, -657, 38, 151, pitch, 18)
        box(c, l - 12, -653, 28, 141, lemon, 14)
        box(c, l - 7, -641, 7, 102, cream, 4)
      }

      word(c, 'MY BUSIEST DAY', 0, -451, 36, 685, 'spaceMono', cream)
      box(c, -429, -151, 856, 5, pitch)
      const unfold = print ? 1 : smooth(t, 0.32, 0.78)

      if (unfold > 0) {
        c.save()
        c.beginPath()
        c.rect(422 - 445 * unfold, -136, 458 * unfold, 487)
        c.clip()

        for (const [j, l] of [...'MTWTFSS'].entries()) {
          word(c, l, 8 + 63 * j, -75, 29, 44, 'spaceMono', oak)
        }

        for (let i = 0; i < count; i++) {
          const left = 8 + ((i + first) % 7) * 63
          const top = -6 + Math.floor((i + first) / 7) * 61
          const landing = print ? 1 : smooth(t, 0.37 + 0.009 * i, 0.51 + 0.009 * i)
          const selected = i === Number(d) - 1

          if (landing > 0) {
            disk(c, left, top, 27 * landing, selected ? red : days[i] ? pitch : '#e4c9a7')
            if (landing > 0.65) {
              word(c, String(i + 1), left, top, 25, 45, 'spaceMono', days[i] ? cream : oak)
            }
          }

          if (selected && circle > 0) {
            for (let j = 0; j < 2; j++) {
              c.beginPath()
              c.ellipse(
                left - 2 + j * 4,
                top + j * 3,
                45 - j * 4,
                37,
                0.16 * j - 0.23,
                -1.28,
                -1.28 + turn * circle,
              )
              c.strokeStyle = red
              c.lineWidth = 4 - j
              c.stroke()
            }
          }
        }

        c.restore()
      }

      trackText('headline', () => {
        word(c, month, -421, -275, 286, 843, 'dmSerifItalic', pitch, 'left')
        word(c, d, dx, dy + 103, size, Math.min(831, size * 0.95), 'anton', pitch)
      })

      for (let i = 0; i < 33; i++) {
        box(c, -454 + i * 28, 385, 15, 3, pitch)
      }

      disk(c, -466, 385, 22, pink)
      disk(c, 466, 385, 22, pink)

      for (let i = 0; i < 48; i++) {
        box(c, -413 + i * 5, 430, 1 + ((i * 3) % 4), 106, pitch)
      }
    })

    pivot(c, cx, cy, slant, () => {
      box(c, -w / 2 - 29, -102, w + 76, 227, pitch, 9)
      box(c, -w / 2 - 38, -113, w + 76, 224, lemon, 9)
      trackText('caption', () => word(c, day.line2, 0, 0, 173, w, 'interTightHeavy', pitch))
    })
    const baseline = print ? 1208 : 1697
    const extent = print ? 107 : 232
    const step = 952 / count

    for (const [j, n] of days.entries()) {
      const h =
        ((print ? 1 : smooth(t, 0.42 + j * 0.012, 0.63 + j * 0.012)) * extent * n) /
        Math.max(...days)

      box(
        c,
        66 + j * step,
        baseline - 6 - h,
        step - 5,
        6 + h,
        j === Number(d) - 1 ? cream : pitch,
        3,
      )
    }
  }
}

// A chain reaction. A day is one domino. Pivot each tile around the foot
// that remains in contact with its shelf and send the impact along the row.
function spots(c: Pen, x: number, y: number, n: number, tone: string) {
  if (n % 2 !== 0) {
    disk(c, x, y, 6, tone)
  }

  if (n > 1) {
    disk(c, x - 12, y + 13, 5, tone)
    disk(c, x + 12, y - 13, 5, tone)
  }

  if (n > 3) {
    disk(c, x + 12, y + 13, 5, tone)
    disk(c, x - 12, y - 13, 5, tone)
  }

  if (n === 6) {
    disk(c, x - 12, y, 5, tone)
    disk(c, x + 12, y, 5, tone)
  }
}

function tile(c: Pen, i: number, p: number) {
  const body = p > 0.085 ? lemon : i % 2 ? pink : cream
  const edge = p > 0.085 ? '#e1ab0d' : i % 2 ? '#ee6244' : '#d7b280'
  const turn = p * 1.04

  oval(c, 25 + p * 46, 7, 53 + 29 * p, 10, '#0000006b')
  pivot(c, 30, 0, turn, () => {
    c.translate(-30, 0)
    box(c, -39, -154, 84, 156, pitch, 12)
    box(c, -34, -149, 74, 146, edge, 8)
    box(c, -39, -154, 69, 154, pitch, 12)
    box(c, -34, -149, 59, 144, body, 8)
    box(c, -34, -81, 59, 4, pitch)
    spots(c, -4, -112, 1 + ((i * 5) % 6), pitch)
    spots(c, -4, -42, 1 + ((i + 3) % 6), pitch)
  })
}

const rack = keyframes(
  [0, 1064, 2.4],
  [0.27, 939, 1.82],
  [0.465, 622, 1.31],
  [0.67, 431, 1.043],
  [0.815, 386, 1],
)
const score = keyframes(
  [0.08, 762, 0.854, -0.062],
  [0.47, 731, 0.838, -0.017],
  [0.76, 617, 0.816, 0],
)
const serial = keyframes(
  [0.17, 0.437, 1453, 0.749, -0.062],
  [0.46, 0.49, 1195, 0.786, -0.017],
  [0.9, 0.5, 945, 0.826, 0],
)

function run(s: Story) {
  const streak = s.facts.find((f) => f.stat === 'streak')!
  const length = parseInt(streak.line1, 10)
  const rows = 4
  const columns = Math.ceil(length / rows)

  return (f: ShotFrame) => {
    const { ctx: c, t, print, height, trackText } = f
    const [y, fill, angle] = score(t)
    const [center, cy, amount, tilt] = serial(t)
    const [edge, scale] = print ? [386, 1.09] : rack(t)
    // Measure both lines against the moving edge so the rack can never
    // overtake a letter between two well-spaced poses.
    const x = print ? 194 : (edge - 9) / 2
    const w = print ? 319 : (edge - 9) * fill
    const cw = print ? 322 : (edge - 9) * amount
    const right = edge + 317 * scale
    const { top, bottom } = liveArea(f)
    const finish = print ? 1 : smooth(t, 0.51, 0.77)
    const line = print ? 1014 : 1394

    box(c, 0, 0, 1080, height, lemon)
    box(c, edge, 0, 1080, height, fir)
    box(c, edge - 9, 0, 9, height, pitch)
    box(c, edge + 13, 0, 5, height, cream)
    const gap = (bottom - top) / rows

    for (let row = 0; row < rows; row++) {
      const shelf = top + gap * (row + 0.89)
      const span = 103 / Math.max(1, columns / 5)

      box(c, edge + 38, shelf, 1127, gap * 0.029, cream)
      box(c, edge + 38, shelf + gap * 0.029, 1127, 14, pitch)
      pivot(c, right, shelf, 0, () => {
        c.scale(scale, scale * (print ? 1.24 : 1.55))
        const depth = columns > 5 ? 5 / columns : 1

        for (let j = columns - 1; j >= 0; j--) {
          const i = row * columns + j

          if (i >= length) {
            continue
          }

          const start = 0.307 + (i * 0.598) / length
          const p = print ? (row === 3 && j >= 3 ? 0 : 0.9) : smooth(t, start, start + 0.09)

          pivot(c, (j - (columns - 1) / 2) * span - 31, 0, 0, () => {
            c.scale(depth, depth)
            tile(c, i, p)
          })
        }
      })
    }

    trackText('headline', () =>
      pivot(c, x, print ? 424 : y, print ? 0 : angle, () => {
        word(c, String(length), 0, 0, 1230, w, 'anton', pitch)
      }),
    )
    trackText('caption', () =>
      pivot(c, print ? 194 : (edge - 9) * center, print ? 735 : cy, print ? 0 : tilt, () => {
        word(c, ['days in', 'a row'], 0, 0, 218, cw, 'interTightHeavy', pitch)
      }),
    )
    const l = print ? 166 : 262
    const ix = print ? 190 : x

    pivot(c, ix, l, print ? 0 : angle, () => {
      word(
        c,
        'LONGEST STREAK',
        0,
        0,
        Math.min(w * 0.081, 58),
        Math.min(w, edge - 52),
        'spaceMono',
        pitch,
      )
    })
    if (finish > 0) {
      for (let i = 0; i < 3; i++) {
        pivot(c, 189, line + 75 * (i - 1), 0, () => {
          c.scale(finish, finish)
          shape(
            c,
            'M-112 -49L0 6L112 -49V3L0 58L-112 3Z',
            i === Math.floor(t * 13) % 3 ? red : pitch,
          )
        })
      }
    }
  }
}

// Eight cut-paper blooms. The stems lengthen before the buds open. Name
// the units in the same breath as the figure and leave the top to the flowers.
const planter = keyframes(
  [0.1, 287, 1152, 449],
  [0.34, 258, 1289, 401],
  [0.58, 213, 1368, 309],
  [0.84, 158, 1488, 238],
)
const ribbon = keyframes(
  [0.085, 786, 1034, 421],
  [0.37, 754, 1271, 479],
  [0.61, 716, 1413, 532],
  [0.93, 671, 1486, 601],
)
const species = [
  [226, 676, 148, 0],
  [847, 573, 206, 1],
  [507, 407, 161, 2],
  [718, 944, 186, 3],
  [103, 1014, 144, 1],
  [926, 1172, 144, 0],
  [404, 1067, 131, 3],
  [507, 771, 161, 2],
]

function flower(c: Pen, id: number, rad: number, amount: number, t: number) {
  const petals = [15, 7, 9, 13][id]
  const color = [red, cream, lemon, pink][id]
  const k = rad * (0.303 + 0.697 * amount)

  c.save()
  c.scale(k / 100, k / 100)

  for (let i = 0; i < petals; i++) {
    pivot(c, 0, 0, (i * turn) / petals + 0.28 * (1 - amount) + t * (id % 2 ? 0.18 : -0.17), () => {
      if (id === 1) {
        shape(c, 'M-12 -4Q-63 -118 -9 -98Q0 -105 12 -94Q53 -101 12 -4Z', color)
        shape(c, 'M0 -22Q-3 -41 -4 -68', pink, 1.8)
      } else if (id === 2) {
        shape(c, 'M0 0Q-48 -69 -6 -110Q23 -84 19 -56Q16 -18 0 0Z', color)
        shape(c, 'M0 -28Q-4 -46 -3 -72', fir, 1.8)
      } else {
        oval(c, 0, -58, 11 + (6 * id) / 3, 48, color)
        oval(c, 0, -42, 2, 22, id === 0 ? oak : red)
      }
    })
  }

  disk(c, 0, 0, 32, pitch)
  disk(c, 0, 0, 26, id === 2 ? red : gold)

  for (let i = 1; i <= 38; i++) {
    const a = 2.4 * i
    const r = Math.sqrt(i) * 3.75

    disk(c, Math.cos(a) * r, Math.sin(a) * r, 1.86, pitch)
  }

  c.restore()
}

function bouquet(s: Story) {
  // The fixture has eight new repositories. There is one bloom per project.
  const n = s.stats.projects

  if (n !== species.length) {
    throw Error('Use the fictional eight-project dataset with this drawing.')
  }

  return (f: ShotFrame) => {
    const { ctx: c, t, print, height, trackText } = f
    const [x, y, w] = print ? [168, 1079, 195] : planter(t)
    const [tx, ty, width] = print ? [673, 1089, 598] : ribbon(t)
    const bottom = print ? 1276 : 1791
    const end = print ? 855 : 1213
    const leaves = species.map(([px, py, r, id], i) => {
      const growth = print ? 1 : smooth(t, 0.043 * i, 0.28 + 0.057 * i)
      const open = print ? 1 : smooth(t, 0.01 + i * 0.085, 0.374 + i * 0.071)

      return {
        xx: px + (px - 510) * 0.11 * (1 - growth) + 12 * Math.sin(6 * t + i),
        yy: 401 + (i % 3) * 124 - (401 + (i % 3) * 124 - py * (print ? 0.69 : 1)) * growth,
        id,
        open,
        r: r * (print ? 0.876 : 1),
      }
    })

    box(c, 0, 0, 1080, height, fir)

    for (const [i, [sx, sy]] of [
      [86, 311],
      [366, 523],
      [704, 262],
      [895, 822],
      [281, 998],
    ].entries()) {
      const glint = 0.5 + 0.5 * Math.cos(t * 9 + i * 2.7)

      sparkle(c, sx, sy * (print ? 0.68 : 1), 12 + 24 * glint, cream)
    }

    for (const [j, { xx, yy }] of leaves.entries()) {
      const root = 510 + ((j % 4) - 2) * 88
      const curl = (j % 2 ? 174 : -163) * (print ? 0.8 : 1)
      const path =
        'M' + root + ' ' + bottom + ' Q' + (xx + curl) + ' ' + (end - 72) + ' ' + xx + ' ' + yy

      shape(c, path, pitch, 28)
      shape(c, path, mint, 16)
      const u = 0.72

      pivot(
        c,
        (1 - u) ** 2 * root + 2 * (1 - u) * u * (xx + curl) + u * u * xx,
        (1 - u) ** 2 * bottom + 2 * (1 - u) * u * (end - 72) + u * u * yy,
        -0.256 + 0.15 * Math.sin(j + t * 4),
        () => {
          c.scale(j % 2 ? -1 : 1, 1)
          shape(c, 'M0 0Q-142 -13 -164 -131Q-24 -125 0 0Z', mint)
          shape(c, 'M-133 -103Q-75 -65 -12 -15', fir, 4)
        },
      )
    }

    for (const { xx, yy, r, id, open } of leaves) {
      pivot(c, xx, yy, 0, () => flower(c, id, r, open, t))
    }

    const threshold = print ? 901 : y - w * 0.762 - 79

    box(c, 0, threshold, 1080, bottom - threshold + 33, mint)
    box(c, 0, threshold, 1080, 9, pitch)
    box(c, 0, threshold + 19, 1080, 3, fir)
    if (!print && t < 0.44) {
      // Registration marks from the seed packet slip below the trim.
      const base = 1307 + 681 * smooth(t, 0.018, 0.44)

      for (let j = 0; j < 3; j++) {
        pivot(c, 656 + j * 142, base, 0, () => {
          disk(c, 0, 0, 58, fir)
          disk(c, 0, 0, 54, mint)
          if (j === 0) {
            disk(c, 0, 0, 21, red)

            for (let i = 0; i < 12; i++) {
              pivot(c, 0, 0, (i * turn) / 12, () => box(c, -2, -41, 4, 13, fir))
            }
          } else if (j === 1) {
            shape(c, 'M0 -40C-9 -21 -28 -6 -28 6A28 28 0 0 0 28 6C28 -6 9 -21 0 -40Z', fir)
            oval(c, -13, 15, 4, 10, cream, -0.54)
          } else {
            shape(c, 'M-23 27Q-49 -30 32 -34Q32 37 -23 27Z', fir)
            shape(c, 'M-33 37L16 -19', mint, 4)
          }
        })
      }
    }

    trackText('headline', () => word(c, String(n), x, y, 1110, w, 'dmSerif', fir))
    trackText('caption', () =>
      word(c, ['new public', 'repos'], tx, ty, 180, width, 'interTightHeavy', fir),
    )
    if (t > 0.68 || print) {
      const k = print ? 1 : smooth(t, 0.68, 0.94)

      sparkle(c, print ? 965 : 977, print ? 949 : 1298, 39 * k, red)
    }
  }
}

// The sleeve from the opening track comes back on Side B. Every day cuts
// one groove into the outer band of the disc. Leave the label readable.
function record(c: Pen, days: readonly number[], t: number, year: number) {
  const roll = t * turn * 0.29
  const high = Math.max(...days)

  disk(c, 0, 9, 518, oak)
  disk(c, 0, 0, 518, pitch)
  disk(c, 0, 0, 512, cream)
  disk(c, 0, 0, 509, pitch)

  for (let i = 0; i < 42; i++) {
    c.strokeStyle = i % 6 === 0 ? '#ab8190' : '#614654'
    c.lineWidth = i % 6 === 0 ? 2.8 : 1.75
    c.beginPath()
    c.arc(0, 0, 186 + i * 7.8, 0, turn)
    c.stroke()
  }

  for (let q = 0; q < 2; q++) {
    const light = 0.28 + Math.sin(roll) * 0.15 + q * Math.PI

    for (let i = 0; i < 34; i++) {
      c.lineWidth = 7
      c.strokeStyle = i % 3 ? '#fff5cd59' : '#ffcda478'
      c.beginPath()
      c.arc(0, 0, 205 + 7.82 * i, light + 0.0004 * i, light + 0.245 + 0.021 * Math.sin(i * 0.72))
      c.stroke()
    }
  }

  for (const [j, n] of days.entries()) {
    const a = (j * turn) / days.length + roll
    const r = (14 + 164 * Math.sqrt(n / high)) * smooth(t, j * 0.0006, 0.4 + j * 0.001)

    pivot(c, 0, 0, a, () => box(c, 293, -2, r, 4, n === high ? lemon : n ? pink : '#724058'))
  }

  disk(c, 0, 0, 180, lemon)
  disk(c, 0, 0, 171, pitch)
  disk(c, 0, 0, 166, red)
  pivot(c, 0, 0, roll, () => {
    disk(c, 0, 0, 47, pitch)
    disk(c, 0, 0, 12, cream)

    for (let i = 0; i < 3; i++) {
      sparkle(
        c,
        82 * Math.cos((i * turn) / 3),
        82 * Math.sin((i * turn) / 3),
        i === 0 ? 33 : 15,
        cream,
      )
    }
  })
  word(c, String(year), 0, -107, 62, 178, 'racing', pitch)
  word(c, 'SIDE B', 0, 114, 42, 140, 'spaceMono', pitch)
}

const jacket = keyframes(
  [0.08, 372, -0.048],
  [0.37, 525, -0.109],
  [0.71, 1056, -0.107],
  [0.96, 1156, -0.06],
)
const stamp = keyframes(
  [0.061, 283, 1437, 241, 0.12],
  [0.36, 661, 1504, 199, 0.071],
  [0.536, 852, 1518, 168, 0.043],
  [0.865, 865, 1360, 160, -0.055],
)
const titleSize = keyframes([0.07, 914, 435], [0.41, 799, 338], [0.71, 591, 249], [0.94, 561, 215])

function album(s: Story) {
  const total = s.facts.find((f) => f.stat === 'commits')!
  const digits = total.title.split(' ')[0]
  const active = total.line1.split(' ')[0]

  return (f: ShotFrame) => {
    const { ctx: c, t, print, height, trackText } = f
    const [base, r] = print ? [819, -0.049] : jacket(t)
    const [x, y, radius, tilt] = print ? [852, 1013, 156, -0.052] : stamp(t)
    const [w, lead] = print ? [541, 171] : titleSize(t)
    const focus = print ? 1 : smooth(t, 0.16, 0.85)

    box(c, 0, 0, 1080, height, red)

    for (let j = 0; j < 44; j++) {
      pivot(c, 478, 664, (j * turn) / 44, () => shape(c, 'M0 0L1500 -55V40Z', gold))
    }

    pivot(c, 504 + 41 * focus, print ? 558 : 846 - 105 * focus, 0, () => {
      const k = print ? 0.852 : 1.07

      c.scale(k, k)
      record(c, s.stats.days, print ? 1 : t, s.year)
    })
    // Pivot around the left end of the sleeve while the seal breaks loose.
    pivot(c, 44, base, r, () => {
      box(c, -322, -27, 1548, 1874, '#200b217a')
      box(c, -317, 0, 1543, 1838, pitch)
      box(c, -311, 8, 1531, 1830, pink)
      box(c, -267, 37, 1586, 5, pitch)
      box(c, -257, 51, 1480, 2, pitch)
      if (!print && t < 0.57) {
        // A die-cut window in the jacket, with one tick per month.
        const x = 871 + 363 * smooth(t, 0.01, 0.51)

        pivot(c, x, 1114, -0.54, () => {
          disk(c, 0, 0, 305, pitch)
          disk(c, 0, 0, 298, pink)
          disk(c, 0, 0, 233, pitch)
          const high = Math.max(...s.stats.months)

          for (const [i, n] of s.stats.months.entries()) {
            pivot(c, 0, 0, (i * turn) / 12, () => {
              box(c, -3, -290, 6, 48, pitch)
              const h = (n * 152) / high

              box(c, -16, -69 - h, 32, h, i % 2 ? lemon : pink, 16)
            })
          }

          disk(c, 0, 0, 51, red)
          disk(c, 0, 0, 11, pitch)
        })
      }

      trackText('headline', () => {
        const title = word(c, digits, 3, lead, w * 0.49, w, 'interTightHeavy', pitch, 'left')

        word(
          c,
          'commits',
          6,
          lead + title.height * 0.5 + w * 0.116,
          w * 0.211,
          w,
          'dmSerifItalic',
          pitch,
          'left',
        )
      })
      const mark = print ? 403 : 531

      if (print || t > 0.71) {
        const n = print ? 1 : smooth(t, 0.71, 0.954)

        box(c, -4, mark, 972 * n, 3, pitch)

        for (let j = 0; j < 72 * n; j++) {
          box(c, 9 + j * 9.5, mark + 14, 2 + ((j * 3) % 7), 36, pitch)
        }

        if (n > 0.85) {
          word(c, '33 RPM', 970, mark + 33, 28, 246, 'spaceMono', pitch, 'right')
        }
      }
    })
    pivot(c, x, y, tilt, () => {
      const k = radius / 170

      c.scale(k, k)

      for (let j = 0; j < 28; j++) {
        pivot(c, 0, 0, (j * turn) / 28, () => shape(c, 'M-27 -146L0 -179L29 -146Z', pitch))
      }

      disk(c, 0, 0, 155, pitch)
      disk(c, 0, 0, 151, lemon)
      disk(c, 0, 0, 142, pitch)
      disk(c, 0, 0, 139, lemon)
      trackText('caption', () => {
        word(c, active, 0, -34, 126, 207, 'anton', pitch)
        word(c, 'active days', 0, 62, 47, 215, 'interTightHeavy', pitch)
      })
    })
    const glint = print ? 1 : smooth(t, 0.56, 0.81)

    for (const [i, [sx, sy]] of [
      [152, 487],
      [926, 354],
      [856, 494],
    ].entries()) {
      sparkle(c, sx, sy * (print ? 0.76 : 1), (62 + 19 * i) * glint, cream)
    }
  }
}

export function numbers(story: Story) {
  const title = 'On air'
  const shots = [
    { at: 2.1, layout: 'receiver', motion: 'tune', draw: broadcast(story, false) },
    { at: 6.7, layout: 'ledger', motion: 'tear off', draw: calendar(story) },
    { at: 11.2, layout: 'spine', motion: 'cascade', draw: run(story) },
    { at: 15.8, layout: 'garden', motion: 'bloom', draw: bouquet(story) },
    { at: 20.3, layout: 'inlay', motion: 'unspool', draw: tape(story) },
    { at: 25.1, layout: 'sleeve', motion: 'press', draw: album(story) },
  ]
  const stock = [
    [pitch, gold],
    [pitch, pink],
    [pitch, lemon],
    [fir, mint],
    [pitch, pink],
    [pitch, pink],
  ]

  return sequence({
    title,
    kind: 'stats',
    opening: broadcast(story, true),
    shots: shots.map((cue) => ({ ...cue, poster: { t: 0.97 } })),
    overlay(f, i) {
      // The tape has its own running counter, machine labels and print grain.
      if (i === 4) {
        return
      }

      const [ink, paper] = stock[Math.max(0, i)]

      folio(f, i, {
        handle: story.handle,
        year: story.year,
        title,
        volume: 2,
        count: shots.length,
        ink,
        paper,
      })
    },
  })
}
