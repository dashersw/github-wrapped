// A worked shot. Change the action, media and composition together in your own director.
import { createCanvas, loadImage, type SKRSContext2D } from '@napi-rs/canvas'
import { face } from '../src/faces.ts'
import { cover } from '../src/footage.ts'
import { keyframes } from '../src/keyframes.ts'
import { grain, mount } from '../src/press.ts'
import type { StudioFrame, Imprint } from './imprint.ts'
import { place, stage, title } from '../src/stage.ts'
import { drawText } from '../src/typography.ts'

const ink = '#201719'
const stock = '#fff2d6'
const orange = '#ff5323'
const border = { paper: stock, ink, margin: 15, offset: [10, 14, '#4e142f42'] as const }

// One real view and what changes when you touch a control. The four
// colored landscapes are original illustrations packed into a single file.
export async function exposures() {
  const image = await loadImage(new URL('./ridges.webp', import.meta.url))
  const w = image.width / 2
  const h = image.height / 2

  return Array.from({ length: 4 }, (_, i) => {
    const part = createCanvas(w, h)

    part.getContext('2d').drawImage(image, (i % 2) * w, Math.floor(i / 2) * h, w, h, 0, 0, w, h)

    return part
  })
}

// Start on one print. Its lower edge lifts the name. The proof strip comes
// up underneath, catching the sentence on the way. Each has its own clock.
const blocking = stage({
  hero: [
    [0, 587, 651, 1182, 931, -4],
    [0.49, 563, 587, 933, 740, 2],
    [0.86, 632, 495, 817, 572, 3],
  ],
  name: [
    [0.02, 537, 1290, 973, 210, -4],
    [0.44, 499, 1179, 906, 200, -0.5],
    [0.86, 389, 960, 671, 153],
  ],
  line: [
    [0.06, 469, 1543, 816, 82, -4],
    [0.53, 520, 1366, 869, 78],
    [0.88, 480, 1143, 846, 79],
  ],
  strip: [
    [0.04, 724, 2060, 1463, 410, -15],
    [0.5, 643, 1730, 1441, 403, -11],
    [0.94, 518, 1518, 1393, 381, -7],
  ],
  test: [
    [0.16, -191, 576, 368, 369, -24],
    [0.79, 193, 545, 292, 395, -11],
  ],
  seal: [
    [0.43, 1250, 1032, 220, 220, 18],
    [0.87, 909, 935, 228, 228, -8],
  ],
})

// A wider, overlapping spread for the 4:5 print. Leave the typography at
// its natural proportions. Keep the two mountains and the four variations.
const print = {
  hero: { x: 573, y: 430, width: 848, height: 422, degrees: 3 },
  test: { x: 180, y: 437, width: 263, height: 340, degrees: -10 },
  name: { x: 382, y: 768, width: 650, height: 127, degrees: -1 },
  line: { x: 469, y: 899, width: 812, height: 68, degrees: 0 },
  strip: { x: 554, y: 1140, width: 1140, height: 262, degrees: -5 },
  seal: { x: 900, y: 754, width: 197, height: 197, degrees: -7 },
}

const compare = keyframes([0.04, 0.05], [0.45, 0.63], [0.78, 0.965])

function seal(ctx: SKRSContext2D, width: number) {
  ctx.translate(width / 2, width / 2)
  ctx.beginPath()

  for (let n = 0; n < 46; n++) {
    const a = (n * Math.PI) / 23
    const radius = width * (n % 2 ? 0.424 : 0.5)

    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius)
  }

  ctx.fillStyle = orange
  ctx.fill()
  drawText(ctx, '04', 0, 0, {
    face: face('unbounded'),
    size: width * 0.4,
    color: ink,
    align: 'center',
    maxWidth: width * 0.66,
  })
}

// Keep only the small folio anchored. The waveform runs on the reel clock.
function folio(ctx: SKRSContext2D, height: number, seconds: number, imprint?: Imprint) {
  const font = { face: face('spaceGrotesk'), color: ink, size: 36 }

  ctx.fillStyle = ink

  for (const y of [146, height - 152]) {
    ctx.fillRect(60, y, 960, 3)
  }

  drawText(ctx, imprint?.handle ?? '@studio', 60, 98, font)
  drawText(ctx, 'GitHub Wrapped  /  ' + (imprint?.year ?? 2026), 1020, 98, {
    ...font,
    align: 'right',
    size: 32,
  })
  drawText(ctx, imprint?.page ?? 'VOL. 01    /    04', 60, height - 93, {
    ...font,
    face: face('spaceMono'),
    size: 30,
  })

  for (let i = 0; i < 42; i++) {
    const h =
      12 + 16 * (1 + Math.cos(i * 1.48 + seconds * 3)) * (0.5 + Math.sin(i * 0.33 + seconds) ** 2)

    ctx.fillRect(480 + i * 13, height - 93 - h / 2, 6, h)
  }
}

export async function afterglow() {
  // Replace these sources with your own verified states. Decode them once.
  const plates = await exposures()

  return ({ ctx, width, height, t, seconds, trackText, print: poster, imprint }: StudioFrame) => {
    const p = poster ? print : blocking(t)

    ctx.fillStyle = stock
    ctx.fillRect(0, 0, width, height)

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 147, width, height - 299)
    ctx.clip()
    // The lines continue across the cut in film time. They bend at the print.
    ctx.save()
    ctx.strokeStyle = orange
    ctx.lineWidth = 2

    for (let i = 0; i < 14; i++) {
      const y = p.hero.y + 17 * i

      ctx.beginPath()
      ctx.moveTo(-20, y - 254)
      ctx.bezierCurveTo(295, y + 81, 610, y + 70 * Math.sin(seconds * 2 + i * 0.2), 1120, y + 44)
      ctx.stroke()
    }

    ctx.restore()

    mount(ctx, p.hero, border, (area) => {
      cover(ctx, plates[1], area)
      const [fraction] = compare(t)
      const x = area.width * fraction
      const y = area.height * 0.54

      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, x, area.height)
      ctx.clip()
      cover(ctx, plates[0], area)
      ctx.restore()
      ctx.fillStyle = stock
      ctx.fillRect(x - 3, 0, 6, area.height)
      ctx.beginPath()
      ctx.arc(x, y, 29, 0, 2 * Math.PI)
      ctx.fill()
      ctx.strokeStyle = ink
      ctx.lineWidth = 4
      ctx.stroke()

      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(x + 6 * side, y - 11)
        ctx.lineTo(x + 17 * side, y)
        ctx.lineTo(x + 6 * side, y + 11)
        ctx.stroke()
      }
    })
    mount(ctx, p.test, border, (area) => cover(ctx, plates[2], area, { x: 0.61, y: 0.43 }))
    place(ctx, p.strip, ({ width: w, height: h }) => {
      ctx.fillStyle = ink
      ctx.fillRect(-120, 0, w + 240, h)
      ctx.fillStyle = stock

      for (const y of [10, h - 35]) {
        for (let x = -100; x < w + 120; x += 53.5) {
          ctx.fillRect(x, y, 29, 25)
        }
      }

      for (let i = 0; i < 4; i++) {
        cover(ctx, plates[i], { x: (w * i) / 4 + 9, y: 54, width: w / 4 - 18, height: h - 108 })
      }
    })
    place(ctx, p.seal, ({ width: w }) => seal(ctx, w))

    trackText('headline', () =>
      title(ctx, p.name, 'Afterglow', { face: face('dmSerifItalic'), color: ink, tracking: -0.03 }),
    )
    trackText('caption', () =>
      title(ctx, p.line, 'I graded a sunset four ways.', { face: face('barlowBold'), color: ink }),
    )
    ctx.restore()
    folio(ctx, height, seconds, imprint)
    grain(ctx)
  }
}
