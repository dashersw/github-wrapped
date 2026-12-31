import type { SKRSContext2D as Context } from '@napi-rs/canvas'
import type { Palette } from './themes.ts'
import { each, ease, turn } from './paint.ts'

export { motions, animate, type Motion } from './presets.ts'
export { ease }
// Reveal the incoming scene through a moving aperture, in screen coordinates.
export function reveal(c: Context, index: number, p: number) {
  c.beginPath()
  if (index % 3 === 0) {
    c.arc(540, 960, 1110 * p, 0, turn)
  } else if (index % 3 === 1) {
    for (let i = 0; i < 9; i++) {
      const height = 1920 * ease(p * 1.4 - i * 0.05)

      c.rect(i * 120, 1920 - height, 121, height)
    }
  } else {
    const x = 1500 * p

    c.moveTo(0, 0)
    c.lineTo(x, 0)
    c.lineTo(x - 420, 1920)
    c.lineTo(0, 1920)
    c.closePath()
  }

  c.clip()
}

// Only the vertical video has space beyond the poster. Keep these accents out of the copy.
export function edges(c: Context, { ink, secondary, primary }: Palette, t: number, index: number) {
  const colors = [ink, secondary, primary]
  const phase = t * turn

  for (const side of [-1, 1]) {
    c.save()
    c.translate(540, side === -1 ? -246 : 1596)
    c.scale(side, side)
    switch (index % 4) {
      case 0:
        each(3, (i) => {
          c.fillStyle = colors[i]
          c.beginPath()
          c.moveTo(-541, 70)

          for (let x = -541; x <= 555; x += 8) {
            c.lineTo(x, -97 + 38 * i + 47 * Math.sin(x * 0.006 + phase + 0.53 * i))
          }

          c.lineTo(555, 70)
          c.fill()
        })
        break
      case 1:
        each(8, (i) => {
          c.strokeStyle = colors[Math.floor(i / 3)]
          c.lineWidth = 9
          c.beginPath()
          c.ellipse(334 * Math.sin(phase), 302, 600, 337 + i * 14, 0, 0, turn)
          c.stroke()
        })
        break
      case 2:
        each(29, (i) => {
          c.save()
          c.translate(39 * i - 546, 29)
          c.rotate(0.31)
          c.fillStyle = colors[Math.floor(i / 4) % 3]
          c.fillRect(-14, -100 - 69 * Math.cos(i * 0.29 + phase), 28, 244)
          c.restore()
        })
        break
      case 3:
        each(12, (i) => {
          c.fillStyle = colors[i % 3]
          c.beginPath()
          c.arc((i - 5.5) * 103, 23, 63 + 32 * Math.sin(i * 0.62 + phase), 0, turn)
          c.fill()
        })
    }

    c.restore()
  }
}
