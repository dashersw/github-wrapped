// A photograph becomes postage. The type rides on the stamp and makes room
// for a paper seal. Change the supplied picture without retiming the lettering.
import { cover } from '../src/footage.ts'
import { keyframes } from '../src/keyframes.ts'
import { Path2D, loadImage, createCanvas, type Canvas, type Image } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'
import { drawText } from '../src/typography.ts'
import { face } from '../src/faces.ts'
import { folio } from '../src/folio.ts'
import type { StudioFrame } from './imprint.ts'

const pink = '#ff8db8'
const acid = '#e8f74f'
const black = '#200f21'
const butter = '#fff3d4'
const settle = keyframes([0, 0], [0.14, 0.005], [0.51, 0.83], [0.67, 1], [1, 1])
const note = keyframes([0, 0], [0.23, 0], [0.42, 0.09], [0.83, 1])
const seal = keyframes(
  [0, 0],
  [0.5, 0],
  [0.66, 0.08],
  [0.79, 1],
  [0.85, 0.94],
  [0.9, 0.975],
  [1, 0.975],
)
const tracking = keyframes([0, 0], [0.705, 0], [0.93, 1], [1, 1])

function edge(w: number, h: number) {
  const outline = new Path2D()
  const nx = 22
  const ny = 24
  const r = Math.min(w / nx, h / ny) * 0.249

  outline.moveTo(0, 0)

  for (let i = 0; i < nx; i++) {
    outline.arc(((i + 0.5) * w) / nx, 0, r, Math.PI, 0, true)
  }

  outline.lineTo(w, 0)

  for (let i = 0; i < ny; i++) {
    outline.arc(w, ((i + 0.5) * h) / ny, r, -Math.PI / 2, Math.PI / 2, true)
  }

  outline.lineTo(w, h)

  for (let i = nx; i > 0; i--) {
    outline.arc(((i - 0.5) * w) / nx, h, r, 0, Math.PI, true)
  }

  outline.lineTo(0, h)

  for (let i = ny; i > 0; i--) {
    outline.arc(0, ((i - 0.5) * h) / ny, r, Math.PI / 2, -Math.PI / 2, true)
  }

  outline.closePath()

  return outline
}

function printStamp(f: StudioFrame, film: Canvas | Image, landscape: Image) {
  const { ctx: c, height, print } = f
  const t = print ? 0.96 : f.t
  const ink = black
  const stock = pink
  const [u] = settle(t)
  const [v] = note(t)
  const [a] = seal(t)
  const [d] = tracking(t)
  const mix = (l: number, r: number, m = u) => l + (r - l) * m

  const type = (
    s: string | string[],
    x: number,
    y: number,
    sz: number,
    width: number,
    fd: Parameters<typeof face>[0] = 'interTightHeavy',
    align: 'left' | 'right' = 'left',
  ) =>
    drawText(c, s, x, y, {
      face: face(fd),
      size: sz,
      maxWidth: width,
      align,
      tracking: -0.025,
      color: ink,
      gap: 0.038,
    })

  c.fillStyle = stock
  c.fillRect(0, 0, 1080, height)
  // The flight path is hidden behind the photograph until it pulls clear.
  const trace = new Path2D(
    'M-100 425Q-12 298 110 384C317 534 -28 619 91 896C211 1180 861 954 1014 1284Q1124 1436 934 1438',
  )

  c.save()
  c.scale(1, print ? 0.617 : 1)
  c.strokeStyle = ink
  c.lineWidth = 6
  c.setLineDash([18, 16])
  c.lineDashOffset = -135 * t
  c.stroke(trace)
  c.restore()

  const width = mix(1190, print ? 580 : 690)
  const h = mix(1160, print ? 669 : 777)
  const centerX = mix(545, print ? 669 : 645)
  const centerY = mix(773, print ? 513 : 827)

  c.save()
  const rise = print ? 554 : mix(861, 758, v)
  const dx2 = mix(483, 415, v)

  c.translate(dx2, rise)
  c.rotate(-0.015 - 0.292 * v)
  const scale = print ? 0.87 : 1

  c.scale(scale, scale)
  c.translate(-337, -372)
  const rim2 = edge(674, 744)

  c.translate(-7, 12)
  c.fillStyle = ink
  c.fill(rim2)
  c.translate(7, -12)
  c.fillStyle = acid
  c.fill(rim2)
  c.strokeStyle = ink
  c.lineWidth = 3
  c.stroke(rim2)
  c.beginPath()

  for (let j = 0; j < 20; j++) {
    const rad = j % 2 === 0 ? 68 : 20

    c.lineTo(116 + rad * Math.cos((j * Math.PI) / 10), 116 + rad * Math.sin((j * Math.PI) / 10))
  }

  c.closePath()
  c.fillStyle = ink
  c.fill()

  c.fillStyle = ink
  c.fillRect(40, 195, 593, 447)
  cover(c, landscape, { x: 44, y: 199, width: 585, height: 439 }, { x: 0.25, y: 0.75, zoom: 1.9 })

  for (let j = 0; j < 5; j++) {
    c.fillRect(54, 662 + 10 * j, 552, 4)
  }

  c.restore()
  c.save()
  c.translate(centerX, centerY)
  c.rotate(mix(-0.035, 0.119))
  c.translate(-width / 2, -h / 2)
  const rim = edge(width, h)

  c.save()
  c.translate(10 * u, 15 * u)
  c.fillStyle = ink
  c.fill(rim)
  c.restore()
  c.fillStyle = butter
  c.fill(rim)
  c.strokeStyle = ink
  c.lineWidth = 2 + 2 * u
  c.stroke(rim)
  const inset = mix(115, 53)
  const first = mix(194, print ? 110 : 121)
  const top = mix(373, print ? 197 : 199)
  const cut = mix(117, 96)

  f.trackText('headline', () => type('Airmail', inset, first, 327, width - inset * 2))
  c.fillStyle = ink
  c.fillRect(44, top - 5, width - 88, h - top - cut + 10)
  cover(c, film, { x: 48, y: top, width: width - 96, height: h - top - cut }, { x: 0.5, y: 0.47 })
  type('AIR MAIL   /   FIRST CLASS', inset, h - 51, 28, width * 0.64, 'spaceMono')
  type(
    String(f.imprint?.year ?? 2024)
      .slice(-2)
      .padStart(2, '0'),
    width - inset,
    h - 52,
    68,
    124,
    'dmSerifItalic',
    'right',
  )
  c.restore()
  const base = print ? 1084 : mix(1557, 1421, v)
  const dx = mix(56, 64, v)

  f.trackText('caption', () =>
    type(['I turned photos', 'into postcards.'], dx, base, 122, mix(944, 655, v), 'interTight'),
  )
  if (a > 0) {
    c.save()
    c.translate(882, print ? 1095 : 1418)
    c.scale(a, a)
    c.rotate(-0.27)
    const round = (r: number, tone: string, line = 0) => {
      c.beginPath()
      c.arc(0, 0, r, 0, 7)
      if (line) {
        c.lineWidth = line
        c.strokeStyle = tone
        c.stroke()
      } else {
        c.fillStyle = tone
        c.fill()
      }
    }

    round(139, ink)
    round(132, acid)
    round(112, ink, 3)
    c.fillStyle = ink
    c.fill(
      new Path2D(
        'M0 -88Q-13 -87 -14 -40L-15 -11L-79 32L-79 47L-13 25L-9 62L-29 75L-30 85L0 77L30 85L29 75L9 62L13 25L79 47L79 32L15 -11L14 -40Q13 -87 0 -88Z',
      ),
    )
    c.restore()
  }

  if (!print && d > 0) {
    c.fillStyle = ink
    c.fillRect(64, 1596, Math.round(933 * d), 3)
    c.save()
    c.beginPath()
    c.rect(64, 1613, Math.round(948 * d), 112)
    c.clip()

    for (let j = 0, x = 64; j < 53; j++) {
      const w = 2 + ((j * 19 + 3 * Math.floor(j / 7)) % 11)

      c.fillRect(x, 1631, w, 66)
      x += w + 3 + (j % 3)
    }

    c.restore()
    if (d > 0.15) {
      type('POSTAGE PAID', 995, 1665, Math.min(1, d * 1.6) * 39, 330, 'spaceMono', 'right')
    }
  }

  folio(f, f.imprint?.index ?? 1, {
    handle: f.imprint?.handle ?? '@studio',
    title: f.imprint ? 'Off hours' : 'On the road',
    volume: 1,
    count: f.imprint?.count ?? 7,
    year: f.imprint?.year ?? 2024,
    ink,
    paper: stock,
  })
}

// Use a real clip by passing a function that returns a decoded frame.
// The offline study uses two crops of the sample landscape.
export async function airmail(picture?: (time: number) => Promise<Canvas | Image>) {
  const landscape = await loadImage(fileURLToPath(new URL('./ridges.webp', import.meta.url)))
  const field = createCanvas(1160, 796)
  const fieldCtx = field.getContext('2d')
  const clock = keyframes([0, 0], [0.15, 0.06], [0.42, 0.84], [0.59, 1], [1, 1])

  function film(t: number) {
    const [p] = clock(t)
    const c = fieldCtx

    c.drawImage(landscape, 0, 0, 1160, 796, 0, 0, 1160, 796)
    if (p > 0) {
      c.save()
      c.beginPath()
      c.rect(0, 0, 1160 * p, 796)
      c.clip()
      c.drawImage(landscape, 1160, 0, 1160, 796, 0, 0, 1160, 796)
      c.restore()
    }

    return field
  }

  return async (f: StudioFrame) => {
    const instant = f.print ? 0.96 : f.t
    const photo = picture ? await picture(instant) : film(instant)

    printStamp(f, photo, landscape)
  }
}
