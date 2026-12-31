// The recording meter lives in the margin. When the bird sings, its
// portrait takes over the page and the name becomes the spine of the book.
import { Path2D, type SKRSContext2D as Pen } from '@napi-rs/canvas'
import { face } from '../src/faces.ts'
import { keyframes } from '../src/keyframes.ts'
import { grain } from '../src/press.ts'
import type { StudioFrame } from './imprint.ts'
import { drawText } from '../src/typography.ts'

const fir = '#10352b'
const leaf = '#205445'
const gold = '#ffbd48'
const lime = '#edfb69'
const cream = '#fff7d4'
const black = '#291820'
const tau = 2 * Math.PI

function ellipse(c: Pen, x: number, y: number, rx: number, ry: number, fill: string, angle = 0) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, tau)
  c.fill()
}

function path(c: Pen, d: string, ink: string, line = 0) {
  const p = new Path2D(d)

  if (line > 0) {
    c.lineWidth = line
    c.strokeStyle = ink
    c.stroke(p)
  } else {
    c.fillStyle = ink
    c.fill(p)
  }
}

function feather(
  c: Pen,
  x: number,
  y: number,
  size: number,
  angle: number,
  fill: string,
  barb: string,
) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.rotate(angle)
  path(c, 'M0 0 Q28 -13 35 14 Q54 55 42 110 Q-2 84 -12 32 Q-17 10 0 0', fill)
  path(c, 'M4 3 Q7 53 37 102 Q19 47 4 3', barb)
  c.restore()
}

function cardinal(c: Pen, t: number, sing: number) {
  c.save()
  c.rotate(0.018 * Math.sin(t * 5))
  path(
    c,
    'M40 118 Q160 126 197 213 L283 467 L264 458 L267 480 L248 473 L247 495 L214 477 Q80 192 40 118',
    '#67182c',
  )
  path(c, 'M128 182 L257 452 L173 208 L276 455 L178 176 Z', '#c3272f')
  path(c, 'M117 231 L237 487 L198 367 Z', '#ed4929')
  c.restore()

  for (const x of [6, 64]) {
    c.save()
    c.translate(x, 230)
    path(c, 'M0 -21 Q-5 34 -30 53 L-54 57 M-25 53 L-11 60', black, 7)
    path(c, 'M-41 56 Q-46 60 -46 67 M-35 56 Q-40 62 -40 68 M-29 55 L-32 66', black, 3.8)
    c.restore()
  }

  path(
    c,
    'M-46 -12 Q85 -42 132 72 Q190 170 192 263 Q155 246 135 229 Q-21 330 -75 137 Q-88 82 -46 -12',
    '#c02436',
  )
  path(c, 'M-46 15 Q29 18 98 155 L117 237 Q89 261 23 243 Q-93 213 -74 85 Z', '#f63225')
  path(c, 'M-60 76 Q-38 205 44 248 Q-87 215 -74 81', '#ff7451')

  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 5; i++) {
      const x = -55 + 13 * i + 2 * j * j
      const y = 116 + 19 * j + (i % 2) * 5

      path(c, `M${x} ${y} q4 10 10 9 q-5 6 -10 -9`, (i + j) % 3 === 1 ? '#e11d24' : '#ff6847')
    }
  }

  path(c, 'M20 50 C138 -1 179 78 230 281 Q141 261 86 202 Q17 132 20 50', black)
  feather(c, 114, 106, 1.8, -0.25, '#662338', '#3b1725')
  feather(c, 89, 79, 1.96, -0.24, '#a62034', '#e64430')
  feather(c, 74, 89, 1.64, -0.25, '#792439', '#f76341')
  feather(c, 45, 79, 1.6, -0.19, '#521a32', '#a63345')
  path(
    c,
    'M8 62 Q104 -10 158 94 L201 191 L164 167 L171 185 L118 143 L134 178 L74 129 L93 167 Q22 141 8 62',
    '#e63928',
  )

  for (let i = 0; i < 4; i++) {
    feather(
      c,
      40 + i * 26,
      73 + (i % 2) * 11,
      0.56 + i * 0.03,
      -0.33,
      i === 1 ? '#f04429' : '#b42331',
      '#ff6547',
    )
  }

  c.save()
  c.rotate(0.058 - 0.085 * sing + Math.sin(t * 13) * 0.02)
  path(
    c,
    'M-70 41 C-96 -66 1 -47 28 -158 L39 -119 L58 -147 L47 -94 L75 -123 Q69 -53 120 31 L103 27 L119 56 L75 41 L105 85 Q46 51 9 99 L-50 97 Z',
    '#f12d23',
  )
  path(c, 'M-65 -3 Q-52 -40 -31 -57 Q7 -77 28 -158 Q33 -81 -5 -44 Q-47 -40 -65 -3', '#ff744e')
  path(c, 'M24 -76 L38 -117 L29 -59 L51 -89 L52 -59 L84 -3 L46 -27 L76 4 L12 -33', '#ca1927')
  path(
    c,
    'M-91 45 Q-87 -35 -21 -34 Q42 -35 51 36 L36 32 L47 48 L29 46 L33 62 L13 59 L5 81 L-3 72 Q-47 113 -62 137 Q-88 105 -86 69 Z',
    black,
  )
  path(c, 'M-80 16 L-29 37 L-73 69 L-125 33 Z', '#8c251b')
  path(c, 'M-73 45 L-23 32 Q-71 -26 -151 31 Q-125 43 -73 45', '#ff8031')
  path(c, 'M-151 31 Q-102 -21 -44 12 Q-90 4 -131 33', gold)
  c.save()
  c.translate(-48, 39)
  c.rotate(-0.255 * sing)
  path(c, 'M-96 -5 Q-66 37 -31 36 L11 -1 Z', '#e0551c')
  path(c, 'M-96 -5 Q-62 7 -3 2 L9 -5 Z', black)
  c.restore()
  const eye = 1 - 0.92 * Math.pow(Math.max(0, Math.cos((t - 0.65) * 8)), 130)

  ellipse(c, -4, -1, 22, 22 * eye, '#541d26')
  ellipse(c, -4, -1, 19, 19 * eye, '#f9753d')
  ellipse(c, -4, -1, 16, 16 * eye, '#180f18')
  ellipse(c, -10, -6, 5 * eye, 5 * eye, cream)
  ellipse(c, 4, 5, 2.1 * eye, 2.1 * eye, '#ffb277')
  ellipse(c, -81, 18, 4, 2.4, '#af391b', 0.18)

  for (let i = 0; i < 9; i++) {
    const y = -14 + i * 7

    path(
      c,
      `M${49 + 4 * Math.sin(i)} ${y} q12 9 ${17 + (i % 3) * 3} 11`,
      i % 3 === 0 ? '#ab1727' : '#ff6c48',
      1.8,
    )
  }

  c.restore()
}

function frond(c: Pen, x: number, y: number, angle: number, s: number, light: boolean) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(s, s)
  const skin = light ? '#44905b' : fir
  const vein = light ? leaf : '#50a76c'

  path(c, 'M0 0 Q33 -78 21 -255', skin, 6)

  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 2; j++) {
      c.save()
      c.translate(i < 1 ? 14 : 23, -45 - i * 32 - j * 9)
      c.scale(j ? -1 : 1, 1)
      c.rotate(-0.08 * i)
      path(c, 'M0 0 Q4 -45 112 -68 Q80 8 0 0', skin)
      path(c, 'M0 0 Q29 -23 98 -60', vein, 1.8)
      c.restore()
    }
  }

  c.restore()
}

function grove(c: Pen, zoom: number, t: number) {
  const bg = c.createLinearGradient(0, 0, 180, 1580)

  bg.addColorStop(0, '#ffe9a8')
  bg.addColorStop(0.4, '#ffb370')
  bg.addColorStop(1, '#ff5570')
  c.fillStyle = bg
  c.fillRect(0, -160, 1080, 2440)
  const y = 763 - 162 * zoom
  const r = 261 + 56 * zoom

  ellipse(c, 780, y, r, r, '#ffecab')

  for (let i = 0; i < 20; i++) {
    c.strokeStyle = '#ffedad8d'
    c.lineWidth = 2
    c.beginPath()
    c.arc(780, y, r + 6 + 11 * i, 0, tau)
    c.stroke()
  }

  for (let i = 0; i < 3; i++) {
    const k = 1 + zoom * (0.12 + i * 0.18)

    c.save()
    c.translate(620, 1072 + zoom * (70 * i - 40) + 163 * i)
    c.scale(k, k)
    c.translate(-565 - i * 217, 0)
    c.fillStyle = ['#fb7d54', '#aa5538', '#692e32'][i]
    c.beginPath()

    for (let j = -210; j < 235; j++) {
      const h =
        Math.sin(j * 0.14 + i * 4) * 33 + Math.sin(j * 0.04 + i) * 101 + Math.sin(j * 0.59) * 4

      c.lineTo(j * 13, h)
    }

    c.lineTo(2200, 1400)
    c.lineTo(-1700, 1400)
    c.closePath()
    c.fill()
    c.restore()
  }

  for (let i = 0; i < 3; i++) {
    const x = 1154 - 127 * i - 272 * t
    const y = 529 + i * 66 - 141 * zoom

    path(c, `M${x} ${y} q25 -8 42 13 q18 -21 38 -22 q-27 6 -38 31 q-23 -22 -42 -22`, black)
  }

  for (let i = 0; i < 15; i++) {
    frond(
      c,
      i * 119,
      1703 + 235 * zoom,
      0.7 * Math.cos(i * 13 + t),
      1.1 + Math.cos(i * 0.64) * 0.4,
      true,
    )
  }
}

const identify = keyframes([0.68, 0], [0.86, 1])
const view = keyframes(
  [0.08, 442, 1, 807, 829],
  [0.49, 292, 1.53, 790, 772],
  [0.77, 154, 2.77, 690, 820],
)
const sing = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)))

export function birdcall({ ctx: c, t, seconds, height, trackText, print, imprint }: StudioFrame) {
  const [edge, k, x, y] = print ? [210, 2.08, 695, 594] : view(t)
  const zoom = (442 - edge) / 288
  const h = height - 200
  const call = sing((t - 0.09) / 0.16) + sing((t - 0.43) / 0.125) + sing((t - 0.78) / 0.18)

  c.fillStyle = fir
  c.fillRect(0, 0, 1080, height)
  c.save()
  c.translate(0, 100)
  c.beginPath()
  c.rect(0, 0, 1080, h)
  c.clip()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  grove(c, zoom, t)
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  path(c, 'M-641 389 C-214 371 -252 277 16 293 Q203 276 520 340', '#2a1e21', 42)
  path(c, 'M-498 417 L-135 352 Q100 282 451 344 L264 289 L-194 306', '#492c27', 12)

  for (let i = 0; i < 27; i++) {
    ellipse(
      c,
      8 + i * 12,
      279 + Math.pow(i / 9, 2) * 4,
      7,
      3,
      i % 4 === 0 ? '#754233' : '#513126',
      -0.26,
    )
  }

  frond(c, 172, 301, 0.51 + Math.sin(t * 7) * 0.09, 0.49, false)
  c.save()
  c.translate(-196, 318)
  c.rotate(-0.05 + Math.sin(t * 9) * 0.1)
  path(c, 'M0 0 L-8 -45 L-29 -80 M-3 -18 L25 -58', fir, 5)
  path(c, 'M-6 -19 Q-4 -87 81 -101 Q78 -45 -6 -19', leaf)
  path(c, 'M-6 -19 Q17 -69 73 -96', fir, 2)
  path(c, 'M-6 -29 Q-38 -99 -105 -78 Q-78 -17 -6 -29', fir)
  path(c, 'M-6 -29 Q-43 -62 -91 -74', '#589355', 2)

  for (let i = 0; i < 3; i++) {
    const x = -12 - 24 * Math.cos(i * 2.08)
    const y = -52 - 21 * Math.sin(i * 2.08)

    ellipse(c, x, y, 15, 16, '#a11625')
    ellipse(c, x - 2, y - 2, 14, 13, '#e73527')
    ellipse(c, x - 6, y - 7, 4, 3, '#ffb981')
  }

  c.restore()
  cardinal(c, t, call)
  c.restore()

  for (let i = 0; i < 5; i++) {
    frond(
      c,
      1080 - 205 * i + 66 * zoom,
      h + 187 + 54 * Math.cos(i * 23),
      0.53 * Math.sin(i + seconds * 0.7),
      1.1 + 0.35 * Math.cos(i) + zoom * 0.51,
      false,
    )
  }

  const [id] = print ? [1] : identify(t)

  if (id > 0) {
    c.save()
    c.translate(edge - 640 + 624 * id, h - 152)
    c.rotate(-0.05)
    path(c, 'M-24 -85 H500 L582 0 L500 85 H-24 Z', fir)
    path(c, 'M-24 -79 H497 L574 0 L497 79 H-24 Z', cream)
    ellipse(c, 500, 0, 26, 26, fir)
    ellipse(c, 500, 0, 13, 13, '#ec3923')
    if (print || t >= 0.85) {
      const press = print ? 0 : Math.max(0, 1 - (t - 0.85) / 0.067) ** 2

      c.translate(239, -6)
      c.scale(1 + 0.15 * press, 1 + 0.15 * press)
      drawText(c, 'Cardinal', 0, 0, {
        face: face('dmSerifItalic'),
        size: 115,
        maxWidth: 381,
        tracking: -0.034,
        color: fir,
        align: 'center',
      })
    }

    c.restore()
  }

  c.fillStyle = lime
  c.fillRect(0, 0, edge, h)
  c.fillStyle = fir
  c.fillRect(edge - 4, 0, 4, h)
  c.save()
  const at = h * 0.532 + 130 * zoom
  let extent = 0

  c.translate(edge * 0.5, at)
  c.rotate(-Math.PI / 2)
  trackText('headline', () => {
    extent = drawText(c, 'Birdcall', 0, 0, {
      face: face('dmSerif'),
      color: fir,
      size: edge * 1.35,
      maxWidth: h * 0.785,
      maxHeight: edge * 0.86,
      align: 'center',
      tracking: -0.045,
    }).width
  })
  c.restore()

  ellipse(c, edge / 2, 80, 21 + call * 8, 21 + call * 8, '#ec3923')
  const stop = at - extent / 2 - 48

  for (let j = 145; j < stop; j += 13) {
    const level = 0.28 + 0.38 * sing((j - 130) / 390) + call * 0.28
    const len = 2 + level * 38 * Math.abs(Math.cos(j * 0.076 + seconds * 4))

    c.fillStyle = fir
    c.fillRect(edge / 2 - len, j, 2 * len, 6)
  }

  for (let j = h - 62; j > at + extent / 2 + 45; j -= 16) {
    const len = 7 + 22 * Math.abs(Math.cos(j * 0.07 + seconds * 3))

    c.fillRect(edge / 2 - len, j, 2 * len, 6)
  }

  trackText('caption', () =>
    drawText(c, ['I turned a song', 'into a name.'], edge + 44, print ? 134 : 232 - 72 * zoom, {
      face: face('barlowBold'),
      size: print ? 109 : 113,
      maxWidth: 1080 - edge - 84,
      color: fir,
      gap: 0.17,
      tracking: -0.025,
    }),
  )
  c.restore()
  const small = { face: face('spaceMono'), color: cream, size: 31 }

  drawText(c, imprint?.handle ?? '@studio', 44, 52, small)
  drawText(c, 'GitHub Wrapped  /  ' + (imprint?.year ?? 2026), 1033, 52, {
    ...small,
    align: 'right',
  })
  drawText(c, imprint?.page ?? 'VOL. 02   /   01', 44, height - 53, small)

  for (let i = 0; i < 41; i++) {
    const d =
      (0.25 + Math.abs(Math.sin(seconds * 4 + i * 0.14))) *
      (0.23 + 0.64 * Math.abs(Math.sin(i * 0.72)))
    const amp = 15 + 48 * d

    c.fillStyle = i / 40 <= t ? lime : '#61987a'
    c.fillRect(548 + 12 * i, height - 50 - amp / 2, 6, amp)
  }

  grain(c, 0.068)
}
