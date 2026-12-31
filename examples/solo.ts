// The action changes the space the name needs. The other tracks compress
// as one waveform fills the screen. Everything can be sought by shot time.
import type { SKRSContext2D } from '@napi-rs/canvas'
import { face } from '../src/faces.ts'
import { keyframes } from '../src/keyframes.ts'
import { grain } from '../src/press.ts'
import type { StudioFrame } from './imprint.ts'
import { drawText } from '../src/typography.ts'

type Context = SKRSContext2D

const ink = '#201221'
const bright = '#fbf7dc'
const lime = '#e2ff4a'
const pink = '#ff8cb4'
const mint = '#69edbb'
const vermilion = '#ff5429'

function box(
  c: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  tone: Context['fillStyle'],
  r = 0,
) {
  c.fillStyle = tone
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

function dot(c: Context, x: number, y: number, r: number, tone: Context['fillStyle']) {
  c.fillStyle = tone
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

function tag(
  c: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: 'left' | 'center' | 'right' = 'left',
) {
  drawText(c, text, x, y, { face: face('spaceMono'), size, color, align, tracking: -0.045 })
}

function knob(c: Context, x: number, y: number, angle: number) {
  dot(c, x + 1, y + 5, 28, '#12100f')
  const light = c.createLinearGradient(x - 14, y - 28, x + 5, y + 24)

  light.addColorStop(0, '#e1ddc8')
  light.addColorStop(0.04, '#736d63')
  light.addColorStop(0.52, '#464039')
  light.addColorStop(1, '#231f1c')
  dot(c, x, y, 26, light)
  dot(c, x, y, 21, '#38352f')
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  box(c, -2, -23, 4, 19, bright, 2)
  c.restore()
}

// Keep each track's rhythm fixed as its envelope changes.
function signal(
  c: Context,
  row: number,
  y: number,
  h: number,
  t: number,
  soloed: number,
  color: string,
) {
  const fall = [0.28, 1, 0.41][row]
  const gain = row === 1 ? 1 : 1 - 0.95 * soloed
  const cells = 196

  for (let i = 0; i < cells; i++) {
    const step = (i + t * 144) / [55, 24, 80][row]
    const phase = step - Math.floor(step)
    const attack = Math.min(1, phase * 18)
    const pulse = attack * Math.pow(1 - phase, 1 / fall)
    const harmonic = 0.64 + 0.17 * Math.sin(i * 37.12 + t * 17) + 0.17 * Math.cos(i * 2.7 + t * 29)
    const height = Math.max(3, (pulse + 0.055) * harmonic * gain * h)

    box(c, 405 + i * 4, y - height / 2, 3.8, height, color, 1.3)
  }
}

function lane(c: Context, index: number, y: number, h: number, t: number, soloed: number) {
  const tone = [mint, pink, lime][index]
  const lit = index === 1 ? soloed : 0
  const muted = index !== 1 && soloed > 0.45

  box(c, 0, y, 1170, h, '#332f31', 17)
  box(c, 2, y + 2, 1166, h - 4, '#1c1b1b', 16)
  box(c, 46, y + 8, 302, h - 16, '#2b2a28', 10)
  box(c, 62, y + 25, 7, h - 50, tone, 3)
  const center = y + h / 2
  const info = center - 26

  drawText(c, ['Bass', 'Drums', 'Keys'][index], 90, info, {
    face: face('interTight'),
    size: 43,
    color: bright,
    tracking: -0.035,
  })
  knob(c, 295, info, [-0.6, 0.8, -1.7][index])
  const controls = center + 37

  box(c, 91, controls - 21, 63, 42, muted ? vermilion : '#43403e', 8)
  tag(c, 'M', 122, controls, 25, muted ? ink : bright, 'center')
  box(c, 161, controls - 21, 63, 42, lit > 0.1 ? lime : '#43403e', 8)
  tag(c, 'S', 192, controls, 25, lit > 0.1 ? ink : bright, 'center')

  for (let j = 0; j < 8; j++) {
    const active = !muted && j < 4 + 2.2 * Math.sin(37 * t + index) + 0.9 * Math.sin(89 * t)

    box(c, 242 + j * 10, controls - 12, 7, 24, active ? (j < 6 ? mint : lime) : '#46443e', 2)
  }

  box(c, 367, y + 8, 794, h - 16, muted ? '#342f33' : tone, 10)

  for (let j = 0; j < 16; j++) {
    const x = 410 + j * 48

    box(c, x, y + 14, 1, h - 28, muted ? '#55434a' : '#00000026')
  }

  const wave = muted ? '#b7aaa8' : ink

  box(c, 385, center, 786, 1.75, wave)
  signal(c, index, center, h - 56, t, soloed, wave)
  if (lit > 0.56) {
    box(c, 397, y + 32, 177, 49, ink, 23)
    tag(c, 'SOLO  ON', 485, y + 56, 25, lime, 'center')
  }
}

function mixer(c: Context, t: number, soloed: number) {
  const panel = c.createLinearGradient(0, 0, 45, 958)

  panel.addColorStop(0, '#383835')
  panel.addColorStop(0.24, '#1c1b19')
  panel.addColorStop(1, '#11100f')
  box(c, 5, 21, 1196, 965, ink, 39)
  box(c, 0, 0, 1196, 965, '#645f54', 38)
  box(c, 4, 5, 1188, 956, panel, 34)

  for (let i = 0; i < 3; i++) {
    dot(c, 78 + i * 35, 52, 10, [vermilion, lime, mint][i])
  }

  tag(c, 'MIDNIGHT   /   03', 208, 52, 25, bright)
  box(c, 532, 20, 114, 64, mint, 16)
  box(c, 577, 40, 9, 24, ink)
  box(c, 593, 40, 9, 24, ink)
  tag(c, '116 BPM', 730, 52, 24, bright)
  tag(c, '4/4', 889, 52, 24, bright)
  dot(c, 999, 52, 11, vermilion)

  for (let i = 0; i < 15; i++) {
    const x = 396 + i * 48

    box(c, x, 139, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 19 : 10, '#aaa59c')
    if (i % 4 === 0) {
      tag(c, String(1 + i / 4).padStart(2, '0'), x, 120, 23, bright)
    }
  }

  tag(c, 'TRACKS', 95, 127, 25, '#d7cdb5')
  const compact = 246 - 85 * soloed
  const drums = 738 - 2 * compact

  lane(c, 0, 175, compact - 5, t, soloed)
  lane(c, 1, 175 + compact, drums - 5, t, soloed)
  lane(c, 2, 175 + compact + drums, compact - 5, t, soloed)
  const play = 504 + 459 * t

  box(c, play - 2, 168, 4, 754, '#fff9de')
  c.beginPath()
  c.moveTo(play - 18, 144)
  c.lineTo(play + 18, 144)
  c.lineTo(play, 175)
  c.fill()

  const [strike] = bloom(t)

  if (strike > 0 && strike < 1) {
    c.globalAlpha = 1 - strike
    c.strokeStyle = lime
    c.lineWidth = 7
    c.beginPath()
    c.arc(194, 581, 33 + 83 * strike, 0, Math.PI * 2)
    c.stroke()
    c.globalAlpha = 1
  }

  const [move] = aim(t)
  const [down] = press(t)

  c.save()
  c.translate(1200 - 994 * move, 802 - 214 * move + 52 * Math.sin(Math.PI * move))
  c.scale(down, down)
  c.rotate(-0.27)
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(72, 69)
  c.lineTo(45, 69)
  c.lineTo(65, 107)
  c.lineTo(42, 118)
  c.lineTo(23, 78)
  c.lineTo(1, 101)
  c.closePath()
  c.lineJoin = 'round'
  c.lineWidth = 11
  c.strokeStyle = ink
  c.stroke()
  c.fillStyle = bright
  c.fill()
  c.restore()
}

const aim = keyframes([0.26, 0], [0.5, 0.87], [0.56, 1])
const bloom = keyframes([0.585, 0], [0.698, 0.85], [0.775, 1])
const press = keyframes([0.56, 1], [0.59, 0.78], [0.63, 1])
const focus = keyframes([0.59, 0], [0.77, 0.91], [0.88, 1])

// Keep the left edge of the name on the same margin. The copy moves to
// its right as the console pushes into the space both lines leave behind.
const heading = keyframes([0, 415, 955], [0.06, 407, 940], [0.27, 316, 441], [0.38, 310, 428])
const copy = keyframes(
  [0, 59, 817, 921],
  [0.09, 59, 803, 895],
  [0.29, 562, 544, 454],
  [0.44, 562, 309, 454],
)
const rise = keyframes(
  [0, 1008, -5],
  [0.09, 1001, -5],
  [0.29, 755, -3.8],
  [0.48, 595, -3.5],
  [1, 561, -2],
)

function bars(c: Context, t: number, y: number) {
  for (let i = 0; i < 69; i++) {
    const v = i / 9 - 9 * t
    const a = 0.5 + 0.5 * Math.sin(16.7 * v)
    const b = 0.5 + 0.5 * Math.sin(2.7 * v)
    const h = 12 + 49 * (a * 0.46 + b * 0.54) ** 2

    box(c, 60 + i * 14, y - h / 2, 7, h, ink)
  }
}

export function solo({ ctx: c, t, print, height, trackText, imprint }: StudioFrame) {
  const [y, title] = heading(print ? 1 : t)
  const [left, cy, room] = copy(print ? 1 : t)
  const [top, angle] = rise(print ? 1 : t)
  const [open] = focus(t)

  box(c, 0, 0, 1080, height, lime)
  c.save()
  c.beginPath()
  c.rect(0, 0, 1080, height - 213)
  c.clip()
  c.translate(540, print ? 381 : top)
  c.rotate((angle * Math.PI) / 180)
  const scale = print ? 0.792 : 1.048

  c.scale(scale, scale)
  c.translate(print ? -611 : -551, 0)
  mixer(c, t, open)
  c.restore()

  trackText('headline', () =>
    drawText(c, 'Solo', 51, print ? 227 : y, {
      face: face('interTightHeavy'),
      size: 510,
      tracking: -0.012,
      color: ink,
      maxWidth: title,
    }),
  )
  trackText('caption', () =>
    drawText(c, ['I isolated', 'the drums.'], left, print ? 229 : cy, {
      face: face('interTight'),
      size: 136,
      tracking: -0.023,
      color: ink,
      maxWidth: room,
    }),
  )

  tag(c, imprint?.handle ?? '@studio', 55, 64, 32, ink)
  tag(c, 'GitHub Wrapped  /  ' + (imprint?.year ?? 2026), 1020, 64, 32, ink, 'right')
  box(c, 54, 112, 971, 3, ink)
  if (!print) {
    box(c, 0, height - 214, 1080, 5, ink)
  }

  bars(c, t, height - 132)
  box(c, 54, height - 68, 971, 2, ink)
  tag(c, 'VOL. 01    /    STEMS', 55, height - 35, 23, ink)
  tag(c, imprint?.page ?? '01  /  07', 1021, height - 35, 24, ink, 'right')
  grain(c, 0.059)
}

export default solo
