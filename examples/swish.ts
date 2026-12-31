// Match cut from a record label to a ball in flight. Both sides of the
// edit use the same registration point, ink and counterclockwise spin.
import { Path2D, type SKRSContext2D as Pen } from '@napi-rs/canvas'
import { face } from '../src/faces.ts'
import { keyframes } from '../src/keyframes.ts'
import { grain } from '../src/press.ts'
import type { StudioFrame } from './imprint.ts'
import { drawText } from '../src/typography.ts'

const ink = '#201623'
const leaf = '#005343'
const sun = '#ff5629'
const lemon = '#edfc48'
const ivory = '#fff4d6'
const tau = 2 * Math.PI
const match = { x: 237, y: 928, r: 203 }

function line(c: Pen, d: string, fill: string, size = 0) {
  const p = new Path2D(d)

  if (size) {
    c.strokeStyle = fill
    c.lineWidth = size
    c.stroke(p)
  } else {
    c.fillStyle = fill
    c.fill(p)
  }
}

function oval(c: Pen, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  c.fill()
}

function plate(c: Pen, x: number, y: number, w: number, h: number, fill: string, r = 0) {
  c.fillStyle = fill
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

function small(c: Pen, words: string, x: number, y: number, size: number, color = ivory) {
  drawText(c, words, x, y, {
    align: 'center',
    color,
    size,
    face: face('spaceMono'),
    tracking: -0.02,
  })
}

function spark(c: Pen, x: number, y: number, size: number, fill: string) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  line(c, 'M-1 0 Q0 -.04 0 -1 Q.04 0 1 0 Q0 .04 0 1 Q-.04 0 -1 0', fill)
  c.restore()
}

function frame({ ctx: c, t, height, print, imprint }: StudioFrame, opening = false) {
  plate(c, 0, 0, 1080, 91, ink)
  plate(c, 0, height - 90, 1080, 90, ink)
  small(c, imprint?.handle ?? '@studio', 107, 48, 32)
  small(c, 'GitHub Wrapped  /  ' + (imprint?.year ?? 2026), 828, 48, 31)
  small(c, opening ? 'VOL. 01' : (imprint?.page ?? '01   /   01'), 150, height - 46, 32)

  for (let i = 0; i < 48; i++) {
    const h = 14 + 29 * Math.abs(Math.sin(i * 0.65 + t * 5) * Math.sin(i * 0.18))

    plate(
      c,
      466 + 12 * i,
      height - 45 - h / 2,
      6,
      h,
      i / 48 <= (print ? 1 : opening ? t * 0.26 : 0.26 + t * 0.74) ? lemon : '#706473',
    )
  }

  grain(c, 0.064)
}

const spin = keyframes(
  [0, 502, 748, 175, 1250],
  [0.2, 503, 744, 175, 1244],
  [0.65, 349, 805, 194, 1329],
  [1, match.x, match.y, match.r, 1398],
)

export function offHours(f: StudioFrame) {
  const { ctx: c, t, trackText } = f
  const [x, y, r, pocket] = spin(t)

  plate(c, 0, 0, 1080, 1920, ivory)

  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * tau

    line(c, `M${x} ${y}l${2400 * Math.cos(a)} ${2400 * Math.sin(a)}`, '#f9b5b5', 16)
  }

  c.save()
  c.translate(x, y)
  c.scale(r, r)
  oval(c, 0.073, 0.12, 3.55, 3.55, '#763036')
  oval(c, 0, 0, 3.55, 3.55, ink)
  c.rotate(0.62 - t * 2.7)

  for (let i = 0; i < 44; i++) {
    const radius = 1.28 + i * 0.05

    if (i % 11 === 10) {
      continue
    }

    c.beginPath()
    c.arc(0, 0, radius, 0, tau)
    c.strokeStyle = i % 11 ? '#725665' : '#dcc2a7'
    c.lineWidth = i % 11 ? 0.008 : 0.015
    c.stroke()
  }

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 20; j++) {
      const angle = -0.2 + (i * tau) / 3 + j * 0.02

      c.beginPath()
      c.arc(0, 0, 2.38, angle, angle + 0.021)
      c.strokeStyle = 'rgba(255,244,215,' + 0.128 * (1 - Math.abs(j - 10) / 10) + ')'
      c.lineWidth = 2.06
      c.stroke()
    }
  }

  c.restore()
  oval(c, x, y, r + 7, r + 7, ivory)
  oval(c, x, y, r, r, sun)
  c.save()
  c.translate(x, y)
  c.scale(r / 200, r / 200)
  c.rotate(0.21 - t * 0.57)
  small(c, 'S I D E   A', 0, -137, 25, ink)
  small(c, 'STEREO', 0, 142, 24, ink)
  drawText(c, '01', 1, 1, {
    face: face('anton'),
    size: 244,
    color: ink,
    align: 'center',
    tracking: -0.03,
  })
  oval(c, 0, 0, 11, 11, ivory)
  c.restore()

  for (let i = 0; i < 3; i++) {
    spark(c, x + r * 1.35 + i * 60, y - r * 1.44 - (i % 2) * 90, i === 1 ? 73 : 33, lemon)
  }

  c.save()
  c.translate(0, pocket)
  c.rotate(-0.128)
  plate(c, -145, -14, 1380, 960, ink)
  plate(c, -145, 0, 1380, 960, lemon)
  const label = {
    face: face('racing'),
    size: 294 - t * 57,
    maxWidth: 960 - t * 258,
    tracking: -0.033,
  }

  trackText('headline', () => {
    drawText(c, 'Off hours', 49, 160, { ...label, color: ink })
  })
  const right = 1000 - t * 312

  plate(c, 56, 303, right - 56, 6, ink)
  trackText('caption', () =>
    drawText(c, 'My year in play', 60, 390, {
      face: face('barlowBold'),
      size: 113,
      maxWidth: 612,
      color: ink,
      tracking: -0.03,
    }),
  )

  for (let i = 0; i < 24; i++) {
    plate(c, 59 + i * 27, 474, 18 - (i % 6) * 3, 126, ink)
  }

  c.translate(1290 - 423 * t, 367)
  c.rotate(-0.07 + t * 0.29)
  c.scale(0.89, 0.89)

  for (let j = 0; j < 26; j++) {
    c.rotate(tau / 26)
    line(c, 'M-23 119 L0 158 L23 119 Z', ink)
  }

  oval(c, 0, 0, 131, 131, ink)
  oval(c, 0, 0, 118, 118, sun)
  small(c, 'SPEED', 0, -65, 29, ink)
  drawText(c, '45', -3, 13, {
    size: 105,
    face: face('unbounded'),
    align: 'center',
    color: ink,
    tracking: -0.06,
  })
  small(c, 'RPM', 0, 78, 27, ink)
  c.restore()
  frame(f, true)
}

function ball(c: Pen, x: number, y: number, r: number, angle: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 200, r / 200)
  c.rotate(angle)
  oval(c, 0, 0, 202, 202, ink)
  oval(c, 0, 0, 194, 194, sun)
  line(c, 'M-194 0 Q-161 178 31 130 Q175 86 165 -100 A194 194 0 0 1 -194 0', '#cc301d')
  line(c, 'M-147 -59 Q-99 -168 38 -153 Q-60 -129 -147 -59', '#ff9563')

  for (let j = -11; j <= 11; j++) {
    for (let i = -11; i <= 11; i++) {
      const a = 16 * i
      const b = 16 * j + 8 * (i % 2)

      if (a * a + b * b < 184 * 184) {
        oval(c, a, b, 2.4, 2.4, '#6318274a')
      }
    }
  }

  line(
    c,
    'M-194 -40 Q-12 104 197 -2 M-25 -193 Q80 -61 11 193 M-141 -141 C-107 46 -133 39 -66 182 M112 -163 C41 1 152 -1 75 182',
    ink,
    11,
  )
  c.restore()
}

function crowd(c: Pen, t: number, score: number) {
  plate(c, 0, 0, 1080, 1920, leaf)

  for (let i = 0; i < 16; i++) {
    const x = i * 244 - 1600

    line(c, `M540 1020 L${x} 82 h123 Z`, '#06664c')
  }

  for (let j = 0; j < 3; j++) {
    const y = 764 + j * 154

    for (let i = 0; i < 6; i++) {
      plate(c, -60 + i * 241, y - 140, 151, 210, '#13382f', 75)
    }

    plate(c, 0, y, 1080, 166, ink)

    for (let i = 0; i < 24; i++) {
      const x = -72 + 54 * i + 19 * j
      const lift = (0.64 + 0.36 * Math.cos(i * 13.2 + j * 4.3 + t * 18)) * score
      const head = y + 36 + 23 * Math.sin(i * 44 + j * 63) - 67 * lift
      const fan = [lemon, '#fe978f', ivory, '#a8ce80', sun][(i + j) % 5]

      if (lift > 0) {
        line(c, `M${x - 32} ${head + 66 - lift * 108} l32 ${lift * 108}l32 ${-lift * 108}`, fan, 10)
      }

      oval(c, x, head, 15, 18, fan)
      plate(c, x - 23, head + 21, 46, 132, fan, 22)
    }

    plate(c, 0, y + 96, 1080, 74, '#130f16')
    plate(c, 0, y + 100, 1080, 8, ivory)

    for (let i = 0; i < 36; i++) {
      oval(
        c,
        26 + i * 32,
        y + 131,
        6,
        6,
        (i + j) % 4 === Math.floor(10 * t) % 4 ? lemon : '#675758',
      )
    }
  }
}

function iron(c: Pen, x: number, y: number, bow: number, front: boolean) {
  c.save()
  c.translate(x, y)
  if (!front) {
    plate(c, -222, -356, 605, 332, '#170e19', 30)
    plate(c, -211, -350, 594, 315, ivory, 25)
    plate(c, -189, -328, 552, 271, ink, 18)
    plate(c, -180, -319, 534, 253, '#fcedbb', 12)
    line(c, 'M-151 -83 L-54 -319 H55 L-42 -83Z M-21 -83 L76 -319 H106 L9 -83Z', ivory)
    line(c, 'M-115 -48 V-196 H118 V-48', sun, 26)
    plate(c, -60, -84, 120, 88, ink, 5)
    plate(c, -40, -77, 80, 74, '#b52f1c')
  }

  const dir = front ? 1 : -1

  for (let j = 0; j < 8; j++) {
    for (const step of [-1, 1]) {
      let weave = ''

      for (let i = 0; i < 7; i++) {
        const a = ((j + 0.5 + (i % 2 ? step / 2 : 0)) / 8) * Math.PI
        const w = 168 - 49 * Math.sin(i * 0.32) + bow * (i * 6)
        const px = w * Math.cos(a) - bow * 6 * i
        const py = dir * (34 - i * 3) * Math.sin(a) + i * (38 + bow * 16)

        weave += (i === 0 ? 'M' : 'L') + px + ' ' + py
      }

      line(c, weave, front ? ivory : '#c6b29a', front ? 7 : 4)
    }
  }

  for (const [color, width] of [
    [ink, 34],
    [sun, 23],
    ['#ffae79', 5],
  ] as const) {
    c.beginPath()
    c.ellipse(0, 0, 177, 33, 0, 0, dir * Math.PI, dir < 0)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  c.restore()
}

const tail = keyframes([0, 0], [0.24, 1], [0.45, 1], [0.58, 0])
const read = keyframes([0, 0], [0.25, 0.04], [0.58, 0.95], [0.81, 1])
const drop = keyframes([0.44, 0], [0.57, 0.14], [0.74, 0.81], [0.96, 1])
const squeeze = keyframes([0.35, 0], [0.57, 0.82], [0.8, 1])
const net = keyframes([0.39, 0], [0.5, 0.75], [0.56, 1], [0.63, -0.19], [0.71, 0.07], [0.86, 0])
const flight = keyframes([0.45, 767], [0.54, 760], [0.665, 852], [1, 754])
const lights = keyframes([0.44, 0], [0.59, 1], [0.89, 0.8], [1, 0.35])

function shot(t: number) {
  const ground = 1532

  if (t <= 0.45) {
    const u = t / 0.45

    return [
      match.x + 530 * (1 - (1 - u) ** 1.55),
      match.y - 10 * u - 1309 * u * (1 - u),
      match.r - 87 * u,
    ]
  }

  const [x] = flight(t)

  if (t < 0.665) {
    const u = (t - 0.45) / 0.215

    return [x, 918 + (ground - 918) * (0.76 * u + 0.24 * u * u), 116 + 39 * u * u]
  }

  const first = t < 0.907
  const a = first ? (t - 0.665) / 0.242 : (t - 0.907) / 0.093

  return [x, ground - (first ? 786 : 116) * a * (1 - a), 155]
}

export function swish(f: StudioFrame) {
  const { ctx: c, t, print, trackText } = f
  const [turn] = print ? [1] : read(t)
  const [pull] = print ? [0] : net(t)
  const [cheer] = print ? [0.73] : lights(t)
  const [x, y, r] = shot(t)

  c.save()
  if (print) {
    c.translate(0, -85)
  }

  const [pan] = print ? [1] : drop(t)
  const [contract] = print ? [1] : squeeze(t)

  c.save()
  c.translate(0, print ? -213 : -358 * pan)
  crowd(c, t, cheer)
  c.restore()
  const floor = print ? 989 : 1212 - 358 * pan

  plate(c, 0, floor, 1080, 1160, '#ffb858')

  for (let j = 0; j < 20; j++) {
    const left = j * 213 - 1500 - 80 * turn

    line(
      c,
      `M${left} 1828 L${(left - 540) * 0.23 + 540} ${floor} h34 L${left + 142} 1828 Z`,
      '#f69342',
    )
  }

  line(c, `M0 ${floor + 27} h1080`, ivory, 14)
  line(c, `M180 ${floor} L-406 1920 M890 ${floor} L1420 1920`, ivory, 18)
  c.beginPath()
  c.ellipse(721, floor + 65, 405, 114, 0, 0, tau)
  c.strokeStyle = ivory
  c.lineWidth = 15
  c.stroke()
  const pole = print ? 711 : 918 - 358 * pan

  plate(c, 783, pole - 71, 450, 59, ink)
  iron(c, 767, pole, pull, false)
  const top = print ? 453 : 476 - 78 * turn

  plate(c, 0, 0, 1080, top, ink)

  for (let row = 0; row < 2; row++) {
    const y = top - 46 + row * 23

    for (let i = 0; i < 55; i++) {
      oval(c, 20 * i + 8, y, 6, 6, (i + row * 2 + Math.floor(25 * t)) % 12 < 8 ? lemon : '#806a32')
    }
  }

  c.save()
  c.translate(54, print ? 288 : 263 - 41 * turn)
  const name = {
    face: face('racing'),
    size: 426,
    tracking: -0.04,
    maxWidth: 960 - 407 * turn,
    maxHeight: 286 - 133 * turn,
  }
  const label = (dx: number, dy: number, color: string) =>
    drawText(c, 'Swish', dx, dy, { ...name, color })

  label(8, 15, sun)
  trackText('headline', () => label(0, 0, ivory))
  c.restore()
  const number = 1378 - 542 * turn

  plate(c, number - 189, print ? 198 : 115, 366, print ? 195 : 206, lemon, 27)
  const register = print || t >= 0.55

  if (register) {
    small(c, 'PTS', number + 94, print ? 297 : 219, 52, ink)
    drawText(c, '+2', number - 68, print ? 296 : 216, {
      size: 157,
      color: ink,
      face: face('anton'),
      align: 'center',
    })
  } else {
    for (let i = 0; i < 36; i++) {
      plate(c, number - 176 + i * 10, 147, 4, 162, ink, 2)
    }
  }

  c.save()
  c.translate(58, print ? 1195 : 1554 - 311 * pan)
  c.rotate(-0.065 + 0.075 * pan)
  trackText('caption', () =>
    drawText(c, ['I shot hoops', 'with a tap.'], 0, 0, {
      color: ink,
      face: face('barlowBold'),
      size: 199,
      maxWidth: 924 - 459 * contract,
      maxHeight: print ? 198 : 296,
      tracking: -0.025,
      gap: 0.09,
    }),
  )
  c.restore()
  const bx = print ? 845 : x
  const by = print ? 1171 : y - 358 * pan * Math.max(0, Math.min(1, 1 - (t - 0.53) / 0.135))
  const radius = print ? 118 : r + 10 * pan
  const width = Math.max(40, radius * (1.13 - (1532 - by) / 1140))

  if (!print && pan > 0.04) {
    const h = 243 * pan

    oval(c, 769, 1930, h * 2.7, h * 1.6, leaf)
    oval(c, 769, 1930, h * 2.44, h * 1.48, ivory)
    oval(c, 769, 1930, h * 2.37, h * 1.43, leaf)
  }

  oval(c, bx, print ? 1284 : 1714, width, width * 0.145, '#66261270')
  if (!print && t < 0.69) {
    const [trail] = tail(t)

    for (let i = 0; i < 18; i++) {
      const a = i / 40

      if (a > t) {
        break
      }

      const [dx, dy] = shot(a)
      const size = 12 * trail * Math.min(1, Math.max(0, 6 * (t - a)))

      if (size > 0.2) {
        oval(c, dx, dy, size * 1.27, size * 1.27, ink)
        oval(c, dx, dy, size, size, lemon)
      }
    }
  }

  ball(c, bx, by, radius, -0.36 - 5.3 * t)
  iron(c, 767, pole, pull, true)
  if (cheer > 0) {
    for (let j = 0; j < 85; j++) {
      const h = (((j * 139.3 + t * 1750) % 1250) + 1250) % 1250

      if (h < top + 32 || h > floor - 30) {
        continue
      }

      const x = ((j + 13) * 94 - 110 + 50 * Math.cos(j + t * 8)) % 1080

      if (x > 420 || (x - bx) ** 2 + (h - by) ** 2 < (radius + 26) ** 2) {
        continue
      }

      c.save()
      c.translate(x, h)
      c.rotate(j * 0.19 + t * 7)
      plate(c, -10, -6, 32 * cheer, 11 * cheer, [lemon, ivory, '#ff94b9', sun][j % 4])
      c.restore()
    }
  }

  c.restore()
  frame(f)
}
