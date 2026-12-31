// A ticket that starts as a landscape. Draw everything at its native aspect
// ratio. The train, skyline and type have separate clocks inside the paper.
import type { SKRSContext2D as Pen } from '@napi-rs/canvas'
import { face } from '../src/faces.ts'
import { keyframes } from '../src/keyframes.ts'
import { grain } from '../src/press.ts'
import type { StudioFrame, Imprint } from './imprint.ts'
import { drawText } from '../src/typography.ts'

const ink = '#221423'
const paper = '#fff0c9'
const gold = '#ffcd53'
const rose = '#ff91af'
const orange = '#ff582c'
const tau = Math.PI * 2

function disc(c: Pen, x: number, y: number, r: number, fill: string) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = fill
  c.fill()
}

function sky(c: Pen, t: number) {
  const wash = c.createLinearGradient(0, 0, 0, 808)

  for (const [at, color] of [
    [0, ink],
    [0.35, '#511939'],
    [0.72, '#e94d4a'],
    [1, gold],
  ] as const) {
    wash.addColorStop(at, color)
  }

  c.fillStyle = wash
  c.fillRect(0, 0, 1000, 998)
  const y = 499 - 192 * t
  const x = 828 - 48 * t

  for (let r = 181; r < 322; r += 12) {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.strokeStyle = '#ffae885e'
    c.lineWidth = 1.5
    c.stroke()
  }

  disc(c, x, y, 163, gold)

  for (let i = 1; i < 72; i++) {
    const u = (i * 631.3) % 1000
    const v = (i * 591.8) % 605

    if ((u - x) ** 2 + (v - y) ** 2 < 172 ** 2) {
      continue
    }

    const r = (i % 7 === 0 ? 13 : 3) * (1 + 0.25 * Math.sin(i + 13 * t))

    c.fillStyle = paper
    c.beginPath()

    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      const radius = j % 2 ? r * 0.23 : r

      c.lineTo(u + radius * Math.cos(a), v + 1.4 * radius * Math.sin(a))
    }

    c.fill()
  }

  // Distant ridges move much less than the lit windows below.
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.moveTo(-2, 910)

    for (let j = 0; j < 100; j++) {
      const u = j * 13 - 110 * t
      const h =
        607 +
        63 * i +
        38 * Math.sin(j / 9 + i * 2) +
        15 * Math.sin(j * 0.5 + i) +
        6 * Math.sin(j * 21)

      c.lineTo(u, h)
    }

    c.lineTo(1150, 910)
    c.fillStyle = ['#a63942', '#752238', '#471832'][i]
    c.fill()
  }
}

function city(c: Pen, t: number) {
  for (let i = 0; i < 28; i++) {
    const x = i * 58 - 468 * t
    const top = 670 + Math.sin(7.43 * i) * 56 + 22 * Math.sin(1.34 * i)
    const tower = i % 6 === 4
    const y = tower ? top - 91 : top

    c.fillStyle = ink
    c.fillRect(x, y, 56, 893 - y)
    c.fillRect(x + 6, y - 11, 34, 11)
    if (tower) {
      c.fillRect(x + 14, y - 55, 27, 56)
      c.fillRect(x + 24, y - 99, 5, 50)
      disc(c, x + 26.5, y - 98, 5, orange)
    }

    for (let k = 0; k < 4; k++) {
      for (let r = 0; y + r * 19 < 823; r++) {
        if ((13 * i + 17 * k + 9 * r) % 7 < 4) {
          continue
        }

        c.fillStyle = (k + i) % 2 ? gold : rose
        c.fillRect(x + 8 + k * 11, y + 8 + r * 19, 6, 9)
      }
    }
  }
}

// The last carriage has an illuminated destination board, riveted sides,
// repeating windows and a headlamp. One long sweep ends at the platform.
function train(c: Pen, x: number) {
  c.save()
  c.translate(x, 876)
  c.beginPath()
  c.moveTo(-14, -71)
  c.lineTo(505, -191)
  c.lineTo(505, -26)
  c.fillStyle = '#ffdb7088'
  c.fill()

  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(-i * 427, 0)
    c.fillStyle = ink
    c.fillRect(-440, -76, 95, 40)

    for (const hub of [-343, -84]) {
      disc(c, hub, -16, 24, ink)
      disc(c, hub, -16, 9, orange)
    }

    c.beginPath()
    c.roundRect(-415, -139, 413, 116, i === 0 ? [26, 86, 24, 18] : 18)
    c.fillStyle = orange
    c.fill()
    c.lineWidth = 6
    c.strokeStyle = ink
    c.stroke()
    c.clip()
    c.fillStyle = paper
    c.fillRect(-415, -133, 418, 74)
    c.fillStyle = ink
    c.fillRect(-415, -136, 442, 8)
    c.fillRect(-415, -55, 415, 6)

    for (let j = 0; j < 8; j++) {
      const left = -401 + j * 49
      const cab = i === 0 && j === 6

      c.fillStyle = ink
      c.beginPath()
      c.roundRect(left, -116, cab ? 114 : 40, 48, 9)
      c.fill()
      c.fillStyle = j % 3 ? gold : rose
      c.fillRect(left + 5, -109, cab ? 44 : 30, 31)
      c.fillStyle = ink
      const person = left + 25 + 5 * Math.sin(j * 6.66 + i)

      disc(c, person, -90, 6, ink)
      c.fillRect(person - 6, -85, 13, 16)
      if (cab) {
        break
      }
    }

    c.fillStyle = gold
    c.fillRect(-421, -41, 430, 4)
    if (i === 0) {
      disc(c, -11, -56, 12, paper)
    }

    c.restore()
  }

  c.restore()
  c.fillStyle = ink
  c.fillRect(0, 874, 1000, 406)
  c.fillStyle = gold
  c.fillRect(0, 882, 1000, 3)

  for (let i = 0; i < 50; i++) {
    c.fillRect(20 * i, 895, 12, 4)
  }
}

function watch(c: Pen, minute: number) {
  disc(c, 0, 0, 121, orange)
  disc(c, 0, 0, 112, ink)
  disc(c, 0, 0, 105, paper)
  c.fillStyle = ink

  for (let i = 0; i < 60; i++) {
    c.rotate(tau / 60)
    c.fillRect(-2.5, -98, 5, i % 5 ? 7 : 20)
  }

  c.save()
  c.rotate((tau * minute) / 60)
  c.fillRect(-6, -76, 12, 92)
  c.restore()
  c.rotate((tau * (11 + minute / 60)) / 12)
  c.fillRect(-9, -54, 18, 68)
  disc(c, 0, 0, 13, orange)
}

function stub(c: Pen, seal: number) {
  c.fillStyle = paper
  c.fillRect(0, 1278, 1000, 298)
  c.fillStyle = ink

  for (let j = 0; j < 68; j++) {
    c.fillRect(17 + j * 14.22, 1490, j % 3 === 0 ? 10 : 4, 45)
  }

  c.fillRect(336, 1320, 3, 118)
  const small = { face: face('spaceMono'), color: ink, size: 30 }
  const large = { face: face('spaceGrotesk'), color: ink, size: 85, tracking: -0.05 }

  drawText(c, 'DEPARTS', 54, 1335, small)
  drawText(c, '23:48', 54, 1412, large)
  drawText(c, 'PLATFORM', 385, 1335, small)
  drawText(c, '05', 385, 1412, large)

  for (let j = 0; j < 40; j++) {
    c.fillRect(4 + j * 25, 1288, 14, 4)
  }

  for (const x of [0, 1000]) {
    disc(c, x, 1280, 34, rose)
  }

  if (seal <= 0) {
    return
  }

  c.save()
  c.translate(793, 1412)
  c.rotate(-0.16)
  c.strokeStyle = orange
  c.lineWidth = 9

  for (const radius of [129, 145]) {
    c.beginPath()
    c.arc(0, 0, radius, -Math.PI / 2, tau * seal - Math.PI / 2)
    c.stroke()
  }

  c.beginPath()
  c.rect(-151, -100, 302 * seal, 200)
  c.clip()
  c.fillStyle = paper
  c.fillRect(-150, -56, 300, 112)
  c.fillStyle = orange

  for (const y of [-56, 48]) {
    c.fillRect(-150, y, 300, 8)
  }

  drawText(c, 'BOARDED', 0, 0, { face: face('anton'), size: 63, color: orange, align: 'center' })
  c.restore()
}

function branding(c: Pen, height: number, seconds: number, imprint?: Imprint) {
  const label = { face: face('spaceGrotesk'), size: 35, color: ink }

  c.fillStyle = ink

  for (const y of [114, height - 116]) {
    c.fillRect(57, y, 966, 3)
  }

  drawText(c, imprint?.handle ?? '@studio', 57, 70, label)
  drawText(c, 'GitHub Wrapped  /  ' + (imprint?.year ?? 2026), 1023, 70, {
    ...label,
    align: 'right',
  })
  drawText(c, imprint?.page ?? 'VOL. 01    /    02', 57, height - 67, {
    ...label,
    size: 29,
    face: face('spaceMono'),
  })

  for (let i = 0; i < 43; i++) {
    const h = 14 + 31 * Math.abs(Math.sin(seconds * 4 + i * 0.26) * Math.cos(i * 0.91))

    c.fillRect(520 + i * 11.7, height - 68 - h / 2, 6, h)
  }
}

// Pull out just as the train enters. The letters fold toward the left
// margin to let the moon rise. The clock moves onto the ticket last.
const pull = keyframes([0, 1.315, 139, 0], [0.44, 1.01, 172, -0.022], [0.81, 0.881, 235, -0.072])
const depart = keyframes([0, 26], [0.44, 658], [0.86, 927])
const heading = keyframes([0.07, 146, 302, 650], [0.54, 107, 270, 612], [0.78, 61, 251, 547])
const boarding = keyframes([0.78, 0], [0.96, 1])

export function nightLine({ ctx: c, t, seconds, height, trackText, print, imprint }: StudioFrame) {
  const [scale, top, angle] = print ? [0.657, 162, -0.06] : pull(t)
  const [left, y, width] = heading(t)
  const [nose] = depart(t)
  const [punch] = boarding(t)

  c.fillStyle = rose
  c.fillRect(0, 0, 1080, height)
  c.save()
  c.beginPath()
  c.rect(0, 116, 1080, height - 231)
  c.clip()
  c.strokeStyle = '#711744'
  c.lineWidth = 2

  for (let i = 0; i < 27; i++) {
    c.beginPath()
    c.arc(1040, 443 + 33 * Math.sin(seconds), 179 + i * 12, 0, tau)
    c.stroke()
  }

  c.translate(540, top + 788 * scale)
  c.rotate(angle)
  c.scale(scale, scale)
  c.translate(-500, -788)
  c.fillStyle = ink
  c.fillRect(-15, 1, 1054, 1618)
  c.fillStyle = paper
  c.fillRect(-18, -18, 1036, 1612)
  c.beginPath()
  c.rect(0, 0, 1000, 1576)
  c.clip()
  sky(c, (nose - 26) / 901)
  city(c, (nose - 26) / 901)
  train(c, nose)
  trackText('headline', () =>
    drawText(c, ['Night', 'Line'], left, y, {
      face: face('shrikhand'),
      size: 236,
      maxWidth: width,
      maxHeight: 445,
      color: paper,
      gap: 0.038,
      tracking: -0.035,
    }),
  )
  const arrival = Math.min(1, Math.max(0, (t - 0.15) / 0.73))
  const rest = arrival * arrival * (3 - 2 * arrival)

  trackText('caption', () =>
    drawText(c, 'I mapped the\nlast train home.', 149 - 82 * rest, 1079 + 34 * rest, {
      face: face('spaceGrotesk'),
      color: paper,
      size: 90,
      maxWidth: 573 + 2 * rest,
      tracking: -0.025,
      gap: 0.18,
    }),
  )
  c.save()
  c.translate(988 - 157 * rest, 1085)
  watch(c, 43 + 5 * rest)
  c.restore()
  stub(c, punch)
  c.restore()
  branding(c, height, seconds, imprint)
  grain(c, 0.067)
}
