// From a real monthly series to the label on a cassette. The most active
// month's column opens the mask. The same data returns on the printed inlay.
import { Path2D, type SKRSContext2D } from '@napi-rs/canvas'
import type { Story } from '../src/director.ts'
import type { ShotFrame } from '../src/sequence.ts'
import { face } from '../src/faces.ts'
import { drawText } from '../src/typography.ts'
import { grain } from '../src/press.ts'
import { keyframes } from '../src/keyframes.ts'

type Context = SKRSContext2D

const pink = '#ff8fb7'
const ink = '#20111c'
const cream = '#fff5d8'
const orange = '#ff5925'
const brick = '#ba2617'
const lemon = '#e2ff4a'

const tau = 2 * Math.PI

function rect(c: Context, x: number, y: number, w: number, h: number, tone: string, r = 0) {
  c.fillStyle = tone
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

function disc(c: Context, x: number, y: number, r: number, tone: string) {
  c.fillStyle = tone
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

function path(c: Context, d: string, color: string) {
  c.fillStyle = color
  c.fill(new Path2D(d))
}

function note(
  c: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  align: 'left' | 'center' | 'right' = 'left',
) {
  drawText(c, text, x, y, { face: face('spaceMono'), size, color, align, tracking: -0.034 })
}

function spool(c: Context, x: number, r: number, t: number) {
  c.save()
  c.translate(x, 267)
  disc(c, 0, 0, r, '#100d0b')

  for (let i = 61; i < r; i += 8) {
    c.strokeStyle = '#35221d'
    c.lineWidth = 2
    c.beginPath()
    c.arc(0, 0, i, 0, tau)
    c.stroke()
  }

  c.rotate(-tau * t)
  disc(c, 0, 0, 60, '#4e3322')
  disc(c, 0, 0, 56, cream)
  disc(c, 0, 0, 44, ink)
  disc(c, 0, 0, 37, pink)

  for (let i = 0; i < 6; i++) {
    rect(c, -7, 26, 14, 24, cream, 2)
    c.rotate(tau / 6)
  }

  c.restore()
}

function fixing(c: Context, x: number, y: number) {
  disc(c, x, y, 15, brick)
  disc(c, x + 1, y + 1, 12, ink)
  disc(c, x - 1, y - 1, 10, '#ffc586')
  path(c, 'M' + (x - 8) + ' ' + y + 'l14 -5 1 4 -14 5Z', ink)
}

function deck(c: Context, months: readonly number[], peak: number, t: number) {
  // A 960 by 600 cassette in local coordinates.
  rect(c, 12, 20, 964, 600, ink, 40)
  rect(c, 0, 0, 960, 600, ink, 38)
  rect(c, 5, 5, 950, 590, brick, 34)
  rect(c, 7, 5, 946, 576, orange, 34)

  for (let j = 0; j < 52; j++) {
    rect(c, 17, j * 10 + 42, 926, 2, '#b5271b65')
  }

  rect(c, 51, 33, 858, 421, brick, 32)
  rect(c, 55, 36, 850, 414, ink, 28)
  rect(c, 60, 41, 840, 404, cream, 24)
  rect(c, 60, 171, 840, 30, orange)
  rect(c, 60, 201, 840, 44, pink)
  rect(c, 60, 245, 840, 47, lemon)
  rect(c, 60, 292, 840, 67, ink)
  rect(c, 90, 189, 94, 83, ink, 12)
  drawText(c, 'A', 137, 230, {
    face: face('interTightHeavy'),
    size: 83,
    align: 'center',
    color: cream,
  })
  note(c, 'C60', 135, 327, 35, cream, 'center')

  c.save()
  c.beginPath()
  c.roundRect(222, 181, 530, 171, 97)
  c.clip()
  rect(c, 222, 181, 530, 171, ink)
  rect(c, 231, 191, 510, 149, '#744632', 69)
  spool(c, 313, 221 - 60 * t, t * 1.25)
  spool(c, 659, 91 + 42 * t, t * 2)
  path(c, 'M414 188h35l-83 160h-35Z M467 188h13l-83 160h-13Z', '#ffffff21')
  c.restore()

  for (let i = 0; i <= 12; i++) {
    rect(c, 375 + i * 17.6, 366, 3, i % 3 ? 7 : 13, ink)
  }

  note(c, 'STEREO', 92, 402, 26)
  note(c, 'NORMAL POSITION   /   TYPE I', 870, 402, 24, ink, 'right')
  note(c, 'Nº', 837, 228, 28, ink, 'center')
  note(c, String(peak + 1).padStart(2, '0'), 832, 324, 49, cream, 'center')
  const base = months[peak]

  for (const [i, value] of months.entries()) {
    const height = (72 * value) / base

    if (height) {
      rect(c, 686 + 16 * i, 145 - height, 11, height, i === peak ? orange : ink, 2)
    }
  }

  path(c, 'M166 591L198 491Q202 472 224 472H736Q758 472 762 490L793 591Z', brick)
  path(c, 'M172 586L204 490Q207 478 220 478H739Q751 478 757 490L788 586Z', orange)

  for (const x of [259, 701]) {
    disc(c, x, 547, 27, brick)
    disc(c, x + 1, 548, 21, ink)
    disc(c, x, 550, 15, pink)
  }

  for (const x of [330, 580]) {
    rect(c, x, 518, 54, 32, brick, 8)
    rect(c, x + 3, 523, 48, 25, ink, 7)
  }

  for (const [x, y] of [
    [31, 29],
    [928, 29],
    [31, 555],
    [928, 555],
    [479, 506],
  ]) {
    fixing(c, x, y)
  }
}

// Read from either direction. The peak month controls the origin of the reveal.
const open = keyframes([0.32, 0], [0.44, 0.125], [0.61, 0.98], [0.69, 1])
const pose = keyframes([0.55, 0], [0.72, -0.035], [1, -0.078])
const word = keyframes(
  [0, 70, 363, 934, 211],
  [0.35, 70, 358, 934, 211],
  [0.62, 136, 583, 633, 126],
  [0.72, 156, 624, 565, 95],
  [1, 156, 624, 565, 95],
)
const value = keyframes(
  [0, 448, 1485, 132],
  [0.27, 405, 1483, 143],
  [0.54, 104, 1441, 218],
  [0.81, 54, 1435, 264],
  [1, 54, 1435, 264],
)
const stamp = keyframes([0.3, 0], [0.43, 0.2], [0.68, 0.78], [0.83, 1])
const style = keyframes([0.27, 0], [0.44, 0.55], [0.52, 1])
const grow = keyframes([-0.09, 0.02], [0, 0.36], [0.18, 0.92], [0.25, 1])
const italic = keyframes([0, 0], [0.45, 0], [0.81, 1])
const intensity = keyframes([0, 0.77], [0.36, 0.1], [0.58, 0.22], [0.8, 1])

function bar(c: Context, x: number, bottom: number, n: number, tone: string) {
  const steps = Math.ceil(n / 24)

  for (let i = 0; i < steps; i++) {
    const h = Math.min(n - i * 24, 20)

    rect(c, x, bottom - 24 * i - h, 68, Math.max(1, h), tone, Math.min(5, h / 2))
  }
}

export function tape({ stats, facts, year, handle }: Story) {
  const peak = Math.max(...stats.months)
  const month = stats.months.indexOf(peak)
  const fact = facts.find((f) => f.stat === 'month')

  if (!fact || !(peak > 0) || stats.months.length !== 12) {
    throw new Error('Use a story with a full monthly series and a top month.')
  }

  const origin = 64 + month * 80 + 34
  const digits = peak.toLocaleString('en-US')

  return ({ ctx: c, t: time, print, trackText, height }: ShotFrame) => {
    const t = print ? 1 : time
    const [reveal] = open(t)
    const [angle] = pose(t)
    const [nameX, nameY, nameW, nameH] = word(t)
    const [left, cy, numberSize] = value(t)
    const [label] = stamp(t)
    const top = print ? 365 : 519
    const page = print ? 0.904 : 1

    rect(c, 0, 0, 1080, height, pink)

    drawText(c, handle, 57, 58, { face: face('spaceMono'), size: 27, color: ink, maxWidth: 530 })
    note(c, 'GitHub Wrapped  /  ' + year, 1020, 58, 27, ink, 'right')
    rect(c, 55, 102, 970, 3, ink)
    rect(c, 55, height - 106, 970, 3, ink)
    note(c, 'SIDE  B   /   12  TRACKS', 57, height - 60, 25)
    note(c, 'PLAY   ' + String(month + 1).padStart(2, '0'), 1020, height - 60, 25, ink, 'right')
    rect(c, 56, height - 26, 967 * (print ? 1 : t), 6, ink)
    if (!print && left > 77) {
      c.save()
      c.translate(55, cy)
      c.scale((left - 77) / 370, 1)

      for (let j = 0; j < 3; j++) {
        path(c, 'M' + j * 114 + ' -59l92 59 -92 59Z', Math.floor(10 * t) % 3 === j ? orange : ink)
      }

      c.restore()
    }

    const [sheet] = style(t)

    if (reveal < 1) {
      for (const [i, n] of stats.months.entries()) {
        const [q] = grow(t - i * 0.003)
        const x = 64 + 80 * i
        const base = 1215
        const size = ((689 * n) / peak) * q

        bar(
          c,
          x,
          base - (1 - (1 - reveal) ** 2) * 7,
          (1 - reveal) * size,
          i === month ? orange : ink,
        )
        c.save()
        c.globalAlpha = 1 - reveal
        note(c, 'JFMAMJJASOND'[i], x + 34, base + 53, 37, ink, 'center')
        c.restore()
      }
    }

    if (reveal > 0) {
      c.save()
      c.translate(540, top + 300 * page)
      c.scale(page, page)
      c.rotate(angle)
      c.translate(-480, -300)
      const width = 70 + 912 * reveal

      c.beginPath()
      c.rect((origin - 94) * (1 - reveal), 0, width, 625)
      c.clip()
      deck(c, stats.months, month, t)
      c.restore()
    }

    const [progress] = italic(t)
    const before = print ? top + 104 * page : nameY
    const edge = print ? 540 + (nameX - 540) * page : nameX

    trackText('headline', () => {
      c.save()
      c.translate(540, top + 300 * page)
      c.rotate(angle)
      if (!print && sheet > 0 && t < 0.73) {
        c.globalAlpha = sheet
        rect(
          c,
          edge - 540 - 16,
          before - top - 300 * page - nameH / 2 - 11,
          nameW + 32,
          nameH + 22,
          cream,
          13,
        )
        c.globalAlpha = 1
      }

      drawText(c, fact.line1, edge - 540, before - (top + 300 * page), {
        size: 420,
        face: face('interTightHeavy'),
        tracking: -0.026,
        color: ink,
        maxWidth: nameW * page,
        maxHeight: nameH * page,
      })
      c.restore()
    })
    drawText(c, 'Top month', 53, print ? 227 : 176 + 107 * label, {
      size: 79 + 161 * label,
      maxWidth: 974,
      maxHeight: print ? 152 : 220,
      face: face('dmSerifItalic'),
      tracking: -0.015,
      color: ink,
    })
    trackText('caption', () => {
      const center = print ? 1088 : cy
      const result = drawText(c, digits, left, center, {
        size: print ? 254 : numberSize,
        face: face('interTightHeavy'),
        color: ink,
        tracking: -0.04,
        maxWidth: Math.min(594, 1020 - left - 267),
      })

      drawText(
        c,
        peak === 1 ? 'commit' : 'commits',
        left + result.width + 31,
        center + 0.19 * result.height,
        {
          size: 78 + progress * 26,
          face: face('interTight'),
          color: ink,
          tracking: -0.036,
          maxWidth: 989 - left - result.width,
        },
      )
    })
    if (!print) {
      const [rate] = intensity(t)

      for (let j = 0; j < 68; j++) {
        const f = 1 + j * 0.14
        const amp =
          (8 +
            Math.pow(0.5 + 0.5 * Math.cos(t * 32 + f * 10), 0.8) *
              100 *
              (0.5 + 0.5 * Math.sin(f * 3))) *
          rate

        rect(c, 56 + 14.3 * j, 1675 - amp * 0.5, 7, amp, ink, 3)
      }
    }

    grain(c, 0.06)
  }
}
