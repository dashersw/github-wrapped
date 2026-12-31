// A fictional short film. The shot list, typography and edit all live here.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'
import { drawText } from '../src/typography.ts'
import { ease, fract, seed, turn } from '../src/paint.ts'
import type { Director, Film, Story, Surface } from '../src/director.ts'
import art from './artwork.ts'

type Context = Surface['ctx']

type Paint = Context['fillStyle']

type Shot = (surface: Surface, t: number) => void

const { sin, cos, PI } = Math

// Register the exact cuts once. Use aliases to avoid collisions with system fonts.
function face(name: string, file: string) {
  const alias = 'Demo ' + name
  const path = fileURLToPath(import.meta.resolve('@expo-google-fonts/' + file))

  if (!GlobalFonts.registerFromPath(path, alias)) {
    throw new Error('Unable to load ' + name)
  }

  return alias
}

const broadcast = face('Shrikhand', 'shrikhand/400Regular/Shrikhand_400Regular.ttf')
const speed = face('Racing Sans One', 'racing-sans-one/400Regular/RacingSansOne_400Regular.ttf')
const fluid = face(
  'DM Serif Display Italic',
  'dm-serif-display/400Regular_Italic/DMSerifDisplay_400Regular_Italic.ttf',
)
const cassette = face('Unbounded Black', 'unbounded/900Black/Unbounded_900Black.ttf')
const grotesk = face('Space Grotesk Bold', 'space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf')
const mono = face('Space Mono Bold', 'space-mono/700Bold/SpaceMono_700Bold.ttf')

function gradient(c: Context, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, top, 0, bottom)

  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))

  return g
}

function circle(c: Context, x: number, y: number, r: number, color: Paint) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, turn)
  c.fill()
}

function polygon(c: Context, color: Paint, ...xy: number[]) {
  c.beginPath()

  for (let i = 0; i < xy.length; i += 2) {
    c.lineTo(xy[i], xy[i + 1])
  }

  c.fillStyle = color
  c.fill()
}

const grain = createCanvas(211, 211)
const ink = grain.getContext('2d')

for (let i = 0; i < 26000; i++) {
  ink.fillStyle = i % 2 ? '#0d0a1c12' : '#ffffff10'
  ink.fillRect(Math.floor(211 * seed(i)), Math.floor(211 * seed(i + 40000)), 1.4, 1.4)
}

function print(c: Context) {
  c.fillStyle = c.createPattern(grain, 'repeat')!
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
}

const radio: Shot = ({ ctx: c, height: h }, t) => {
  const red = '#fb381b'
  const black = '#221610'
  const cream = '#fff0d0'
  const y = h * 0.6
  const p = t * turn
  const lead = 1 - ease(t * 6)
  const tuning = sin(p * 2) * 0.34 + sin(p) * 0.65

  c.fillStyle = red
  c.fillRect(0, 0, 1080, h)
  c.save()
  c.beginPath()
  c.rect(0, h * 0.39, 1080, h * 0.455)
  c.clip()
  c.lineWidth = 8
  c.strokeStyle = '#ff7142'

  for (let i = 0; i < 26; i++) {
    c.beginPath()
    c.arc(510, y, 65 + 27 * (i + fract(t * 7)), 0, turn)
    c.stroke()
  }

  c.restore()
  // Rounded lettering from a 1970s radio ad, staggered around the FM badge.
  const titleSize = 253
  const lineOffset = h < 1500 ? 108 : 120
  const titleY = h * 0.21

  drawText(c, 'Paper', 57 - 18 * lead, titleY - lineOffset, {
    face: broadcast,
    size: titleSize,
    color: cream,
    tracking: -0.008,
  })
  drawText(c, 'Radio', 1021 + 16 * lead, titleY + lineOffset, {
    face: broadcast,
    size: titleSize,
    color: black,
    align: 'right',
    tracking: -0.008,
  })
  circle(c, 964, titleY - 142, 59, black)
  drawText(c, 'FM', 964, titleY - 142, { face: mono, size: 51, color: cream, align: 'center' })
  c.save()
  c.translate(547, y + 14 * cos(2 * p) + 48 * lead)
  c.rotate(-0.11 + 0.045 * cos(p))
  const zoom = (h < 1500 ? 0.91 : 1.04) + 0.045 * sin(PI * t)

  c.scale(zoom, zoom)
  // Reuse a single radio illustration as a floating prop, without its old stage.
  art.radio(
    {
      ctx: c,
      t,
      days: [],
      months: [],
      colors: {
        paper: red,
        ink: black,
        primary: '#ffb42c',
        secondary: '#c33110',
        highlight: cream,
      },
    },
    (text, x, y, size, color) =>
      drawText(c, text, x, y, { face: mono, size, color, align: 'center' }),
  )
  c.restore()
  const base = h * 0.845

  c.fillStyle = cream
  c.fillRect(0, base, 1080, h)

  for (let i = 0; i <= 100; i++) {
    c.fillStyle = black
    c.fillRect(58 + 9.6 * i, base + 12, 3, i % 5 ? 16 : 37)
  }

  c.fillStyle = red
  c.fillRect(535 + 456 * tuning, base - 8, 11, 70)
  const dialY = base + Math.round(h * 0.074)

  drawText(c, 'ONE DIAL. NO MENUS.', 60, dialY, {
    face: mono,
    size: 42,
    tracking: 0.018,
    color: black,
  })
  drawText(c, (98 + tuning * 9.5).toFixed(1) + ' MHz', 1020, dialY, {
    face: mono,
    size: 52,
    align: 'right',
    color: black,
  })
  print(c)
}

const drive: Shot = ({ ctx: c, height: h }, t) => {
  const p = turn * t
  const y = h * 0.6
  const dark = '#080523'
  const neon = '#fc287b'
  const ice = '#68fffb'

  c.fillStyle = gradient(c, 0, y, '#020628', '#151581', '#4a28d7', '#f23296', '#ff815d')
  c.fillRect(0, 0, 1080, h)

  for (let i = 0; i < 136; i++) {
    circle(
      c,
      1080 * fract(seed(i) - t * 0.07),
      seed(i + 56) * y,
      0.45 + seed(i + 13) * 2,
      '#dafcff',
    )
  }

  // The sunset passes behind the skyline as the camera moves sideways.
  const x = 530 + 110 * sin(p)

  c.save()
  c.beginPath()
  c.arc(x, y - (h < 1500 ? 79 : 106), 274, 0, turn)
  c.clip()
  c.fillStyle = gradient(c, y - 380, y, '#fffec1', '#ffb43f', '#ff2763')

  for (let i = 0; i < 24; i++) {
    c.fillRect(0, y - 388 + 18 * i, 1080, Math.min(19, 23 - i * 0.75))
  }

  c.restore()

  for (let d = 0; d < 3; d++) {
    for (let i = 0; i < 39; i++) {
      const l = 1220 * fract(i / 39 - t * 0.105 * (d + 1)) - 65
      const size = 12 + seed(i + 41 * d) * (Math.abs(540 - l) * 0.61 + 98) - d * 8

      c.fillStyle = ['#a32690', '#381075', dark][d]
      c.fillRect(l, y - size, 34, size + 20)
      c.fillRect(l + 10, y - size - 12, 9, 16)
      c.fillRect(l + 13, y - size - 34, 2, 34)
      if (d !== 2) {
        continue
      }

      c.fillStyle = i % 3 ? '#2c48ff' : '#ff70bc'

      for (let j = 0; j < size / 17; j++) {
        if (seed(i * 71 + j) > 0.35) {
          c.fillRect(l + 6, y - size + 15 * j, 13, 5)
        }
      }
    }
  }

  const floor = h - y

  c.fillStyle = gradient(c, y, h, '#4e23a9', '#10092d', '#190740')
  c.fillRect(0, y, 1080, floor)
  const vx = 540 + 100 * sin(p * 2)

  for (const s of [-1, 1]) {
    for (let i = 1; i <= 21; i++) {
      const k = fract(i / 21 + 3 * t) ** 3
      const a = vx + s * (58 + 650 * k)
      const b = y + floor * k

      c.fillStyle = i % 2 ? ice : neon
      c.fillRect(a, b, s * 660, 3 + 6 * k)
    }

    polygon(c, ice, vx + s * 45, y, vx + s * 53, y, 540 + s * 753, h, 540 + s * 691, h)

    for (let i = 0; i < 9; i++) {
      const k = fract(i / 9 + t * 3) ** 3
      const a = vx + (540 - vx) * k + s * (17 + 269 * k)
      const b = y + floor * k
      const w = 2 + 16 * k
      const dx = (540 - vx + s * 269) * 0.1 * k

      polygon(
        c,
        '#f9ffff',
        a - w,
        b,
        a + w,
        b,
        a + w + dx,
        b + floor * 0.1 * k,
        a - w + dx,
        b + floor * 0.1 * k,
      )
    }
  }

  const car = 540 + 166 * sin(p * 2 - 0.48)

  c.save()
  c.translate(car, y + floor * 0.43 + 4 * cos(p * 22))
  const carScale = 1.33 + 0.18 * sin(PI * t)

  c.scale(carScale, carScale)
  c.rotate(0.032 * cos(p * 2))

  for (const s of [-1, 1]) {
    c.fillStyle = dark
    c.fillRect(s * 151 - 29, 15, 58, 77)
    polygon(
      c,
      gradient(c, 8, 215, '#ff227899', '#ff288b00'),
      s * 87,
      4,
      s * 160,
      4,
      s * 330,
      222,
      s * 97,
      222,
    )
  }

  polygon(
    c,
    gradient(c, -103, 75, '#fe98f2', '#664af6', '#33c5f3', '#37168b', '#0e061e'),
    -201,
    43,
    -197,
    -21,
    -144,
    -44,
    -100,
    -103,
    100,
    -103,
    144,
    -44,
    197,
    -21,
    201,
    43,
    157,
    72,
    -157,
    72,
  )
  polygon(c, dark, -129, -44, -94, -96, 94, -96, 129, -44)

  for (let i = 0; i < 6; i++) {
    c.fillStyle = '#8854ff'
    c.fillRect(-94 - i * 6, -92 + i * 8, 188 + i * 12, 3)
  }

  c.fillStyle = dark
  c.fillRect(-193, -17, 386, 56)
  c.fillRect(-205, -31, 410, 7)
  c.fillStyle = ice
  c.fillRect(-32, 8, 64, 23)

  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      c.shadowColor = neon
      c.shadowBlur = 15
      c.fillStyle = '#ff145f'
      c.fillRect(s * (69 + 29 * i) - 13, -6, 26, 30)
      c.fillStyle = '#fff9db'
      c.fillRect(s * (69 + 29 * i) - 11, -1, 22, 10)
    }
  }

  c.restore()
  c.save()
  c.translate(540, h * 0.188 + 29 * (1 - ease(t * 6)))
  c.rotate(-0.085)
  // The cut has its own forward lean. Offset the two lines like a racing decal.
  const size = h < 1500 ? 244 : 284

  for (const [i, word] of ['NIGHT', 'DRIVE'].entries()) {
    const y = (i - 0.5) * size * 0.725
    const x = (i ? 1 : -1) * (48 + 34 * (1 - ease(t * 7)))
    const style = { face: speed, size, tracking: -0.016, align: 'center' } as const

    drawText(c, word, x + 7, y + 16, { ...style, color: dark })
    drawText(c, word, x + 1, y + 7, { ...style, color: neon })
    drawText(c, word, x, y, {
      ...style,
      color: gradient(
        c,
        y - size * 0.34,
        y + size * 0.34,
        '#ffffff',
        '#7ceaff',
        '#566ee8',
        '#caffff',
        '#fff8fc',
      ),
    })
  }

  c.restore()
  c.fillStyle = dark
  c.fillRect(149, h * 0.906 - 40, 782, 80)
  drawText(c, 'THE BASS SETS THE SPEED', 540, h * 0.906, {
    face: grotesk,
    size: 44,
    tracking: 0.09,
    color: '#ffffff',
    align: 'center',
  })
}

// A twisting sheet with a shifting normal, projected into the plane of the cover.
const drift: Shot = ({ ctx: c, height: h }, t) => {
  const phase = t * turn
  const pine = '#002d35'

  c.fillStyle = gradient(c, 0, h, '#acece0', '#f4f3df', '#dbfdff', '#96d6ec')
  c.fillRect(0, 0, 1080, h)
  drawText(c, 'Drift', 540, h * 0.201, {
    face: fluid,
    size: 442,
    maxHeight: h * 0.294,
    maxWidth: 937,
    color: pine,
    tracking: -0.018,
    align: 'center',
  })
  drawText(c, 'A LIVE VISUALIZER', 68, h * 0.887, {
    face: grotesk,
    size: 38,
    tracking: 0.085,
    color: pine,
  })

  for (let i = 0; i < 49; i++) {
    const y = h * 0.887
    const a = 6 + 14 * (1 + sin(i * 0.28 + phase * 3)) * Math.abs(cos(i * 0.56 - phase * 4))

    c.fillStyle = pine
    c.fillRect(578 + 9 * i, y - a, 5, 2 * a)
  }

  for (const layer of [0, 1]) {
    const center = h * (layer ? 0.61 : 0.574)
    const points = Array.from({ length: 301 }, (_, i) => {
      const x = -130 + i * 4.5
      const u = x / 1080
      const angle = u * 6.6 + phase * (layer ? -1 : 1) + layer * 2.7
      const wave = sin(u * 4.8 + 1.6 * layer + phase)
      const y = center + h * (0.091 * wave + 0.105 * (0.5 - u))
      const half = h * (layer ? 0.135 : 0.089)
      const dx = 105 * cos(angle)
      const dy = half * sin(angle)

      return { x, y, dx, dy }
    })

    for (let i = 0; i < 108; i++) {
      const v = i / 107
      const light = 0.5 + 0.5 * cos(turn * v * 2.1 + phase)
      const deep = layer ? 190 + 13 * cos(phase + v * 6) : 164
      const value = layer ? 13 + light * 69 : 45 + light * 37
      const path = (n: number, s: number) => {
        const { x, y, dx, dy } = points[n]

        c.lineTo(x + s * dx, y + s * dy)
      }

      const stripe = v * 2 - 1

      c.beginPath()

      for (let j = 0; j < points.length; j++) {
        path(j, stripe)
      }

      for (let j = points.length - 1; j >= 0; j--) {
        path(j, stripe + 0.026)
      }

      c.fillStyle = `hsl(${deep}, 83%, ${value}%)`
      c.fill()
      c.strokeStyle = i % 6 === 0 ? '#f0fdf995' : '#07244328'
      c.lineWidth = i % 6 === 0 ? 1.7 : 0.7
      c.stroke()
    }
  }

  print(c)
}

const tape: Shot = ({ ctx: c, height: h }, t) => {
  const black = '#13140f'
  const wheat = '#f7ff51'
  const bone = '#fffae5'
  const p = t * turn

  c.fillStyle = wheat
  c.fillRect(0, 0, 1080, h)
  const cy = h * 0.465
  const size = Math.min(h * 0.78, 1310)
  const top = cy - size / 2

  c.save()
  c.translate(0, 90 * (1 - ease(t * 7)))
  c.beginPath()
  c.moveTo(251, top)
  c.lineTo(658, top)
  c.bezierCurveTo(1083, top, 1089, cy - 88, 839, cy - 21)
  c.bezierCurveTo(1126, cy + 35, 1107, top + size, 678, top + size)
  c.lineTo(251, top + size)
  c.closePath()
  c.fillStyle = black
  c.fill()
  c.save()
  c.translate(55, cy + size / 2)
  c.rotate(-PI / 2)
  // The remaining space on the cassette spine becomes a run of timing stripes.
  const spine = drawText(c, 'SIDE', 0, 87, {
    face: cassette,
    size: 220,
    color: black,
    tracking: 0.015,
  })
  const start = spine.width + 42
  const stripes = Math.floor((size - start) / 30)

  c.fillStyle = black

  for (let i = 0; i < stripes; i++) {
    const step = (size - start) / stripes
    const w = 4 + ((step - 8) * (i + 1)) / stripes

    c.fillRect(start + (i + 1) * step - w, 0, w, 174)
  }

  c.restore()

  // The cutouts in the B are the two spools of a cassette.
  for (const s of [-1, 1]) {
    c.save()
    c.translate(653 + (s === 1 ? 19 : 0), cy + s * 0.25 * size)
    const r = 177 + 37 * s * (2 * t - 1)

    circle(c, 0, 0, 248, '#30312b')
    circle(c, 0, 0, 241, black)
    circle(c, 0, 0, 227, bone)
    circle(c, 0, 0, r, black)

    for (let i = 96; i < r; i += 4) {
      circle(c, 0, 0, r - i + 96, i % 8 ? '#24221d' : black)
    }

    c.rotate(p * 4 + s * 0.5)
    circle(c, 0, 0, 102, '#fc5c25')
    circle(c, 0, 0, 81, black)

    for (let i = 0; i < 6; i++) {
      c.rotate(PI / 3)
      c.fillStyle = bone
      c.fillRect(-15, 39, 30, 44)
      circle(c, 0, 0, 50, bone)
    }

    circle(c, 0, 0, 34, black)
    c.restore()
  }

  c.restore()
  c.fillStyle = black
  c.fillRect(54, h * 0.892, 972, 5)
  drawText(c, 'I DIGITIZED MY TAPES', 56, h * 0.927, {
    face: mono,
    size: 49,
    tracking: 0.03,
    color: black,
  })
  drawText(c, 'C90', 1026, h * 0.927, { face: cassette, size: 55, color: black, align: 'right' })
  print(c)
}

function numbers({ stats, facts, year }: Story): Shot[] {
  const { days, months, hours } = stats
  const total = days.reduce((a, b) => a + b, 0)
  const peak = hours.indexOf(Math.max(...hours))
  const month = months.indexOf(Math.max(...months))
  const monthName = facts.find((item) => item.stat === 'month')!.line1
  const white = '#fbfaf5'

  const yearbook: Shot = ({ ctx: c, height: h }, t) => {
    c.fillStyle = gradient(c, 0, h, '#230668', '#3925ed', '#3514c1', '#180249')
    c.fillRect(0, 0, 1080, h)
    const top = h * 0.093

    drawText(c, String(year), 54, top, { face: cassette, size: 73, tracking: -0.023, color: white })
    drawText(c, 'GITHUB WRAPPED', 1026, top, {
      face: mono,
      size: 38,
      tracking: 0.065,
      color: white,
      align: 'right',
    })
    c.save()
    c.translate(540, h * 0.498)
    c.rotate(t * 1.1)
    const max = Math.max(...days)

    for (const [i, n] of days.entries()) {
      c.rotate(turn / days.length)
      if (!n) {
        continue
      }

      const length = ((143 * n) / max) * ease((t * 3.1 - i / days.length) * 1.5)

      c.fillStyle = `hsl(${163 + (130 * i) / days.length},100%,${60 + 17 * sin(i * 0.066 + t * turn)}%)`
      c.fillRect(317, -2, 8 + length, 4.35)
    }

    c.restore()
    const value = total.toLocaleString('en-US')
    // Animate the type size uniformly around its optical center.
    const size = 178 + 30 * ease(t * 4)

    drawText(c, value, 540, h * 0.5 - 29, {
      face: grotesk,
      size,
      maxWidth: 542,
      tracking: -0.027,
      color: white,
      align: 'center',
    })
    drawText(c, 'COMMITS', 540, h * 0.5 + 113, {
      face: mono,
      size: 43,
      tracking: 0.14,
      color: white,
      align: 'center',
    })
    drawText(c, days.filter(Boolean).length + ' active days', 540, h * 0.904, {
      face: grotesk,
      size: 80,
      tracking: -0.04,
      color: white,
      align: 'center',
      maxWidth: 960,
    })
  }

  const bars: Shot = ({ ctx: c, height: h }, t) => {
    const ink = '#35152b'
    const hot = '#fe2637'
    const pink = '#ffb7d4'

    c.fillStyle = pink
    c.fillRect(0, 0, 1080, h)
    drawText(c, 'My busiest month', 59, h * 0.098, {
      face: grotesk,
      size: 58,
      color: ink,
      tracking: -0.035,
    })
    drawText(c, monthName, 54, h * 0.258, {
      face: cassette,
      size: 384,
      color: ink,
      tracking: -0.036,
      maxWidth: 966,
      maxHeight: h * 0.215,
    })
    circle(c, 74, h * 0.411, 14, hot)
    drawText(c, months[month].toLocaleString('en-US') + ' COMMITS', 105, h * 0.411, {
      face: mono,
      size: 43,
      color: ink,
      tracking: 0.04,
    })
    const max = months[month]
    const axis = h * 0.877

    months.forEach((value, i) => {
      const x = 60 + i * 81
      const v = (value / max) * h * 0.392 * ease((t - 0.02 * i) * 5.7)

      c.fillStyle = i === month ? hot : ink
      c.beginPath()
      c.roundRect(x, axis - v, 68, v, [34, 34, 0, 0])
      c.fill()
      if (v > 74) {
        circle(c, x + 34, axis - v + 34, 15, pink)
      }

      drawText(c, 'JFMAMJJASOND'[i], x + 34, axis + 42, {
        face: mono,
        size: 39,
        color: ink,
        align: 'center',
      })
    })
    const line = axis - h * 0.386 * ease(t)

    c.fillStyle = '#ffecf6'
    c.fillRect(52, line, 970, 3)
    print(c)
  }

  const clock: Shot = ({ ctx: c, height: h }, t) => {
    const bg = '#171918'
    const hi = '#ff5a1d'

    c.fillStyle = bg
    c.fillRect(0, 0, 1080, h)
    const mid = h * 0.427
    const max = Math.max(...hours)

    c.save()
    c.translate(540, mid)

    for (let i = 0; i < 120; i++) {
      const index = i / 5
      const angle = (i * turn) / 120

      c.save()
      c.rotate(angle)
      const length = i % 5 ? 24 : 60 + (hours[index] * 147) / max

      c.fillStyle = i % 5 ? '#766e5b' : peak === index ? hi : white
      c.fillRect(i % 5 ? -2 : -8, -443, i % 5 ? 4 : 16, length)
      c.restore()
      if (i % 5 === 0) {
        drawText(c, String(index).padStart(2, '0'), 487 * sin(angle), -487 * cos(angle), {
          face: mono,
          size: 36,
          color: peak === index ? hi : white,
          align: 'center',
        })
      }
    }

    // A thin second hand keeps sweeping after the hour hand settles.
    c.save()
    c.rotate(turn * t)
    c.fillStyle = '#ff5a1d99'
    c.fillRect(-2, -439, 4, 511)
    c.restore()
    c.rotate(turn * (peak / 24 + ease(t * 3)))
    c.fillStyle = hi
    c.fillRect(-6, -460, 12, 563)
    c.restore()
    circle(c, 540, mid, 53, hi)
    circle(c, 540, mid, 22, bg)
    const time = String(peak).padStart(2, '0') + ':00'

    const line = h * 0.874

    drawText(c, time, 53, line, {
      face: grotesk,
      size: 231,
      maxWidth: 568,
      tracking: -0.024,
      color: white,
    })
    drawText(c, 'PEAK HOUR', 684, line - 39, { face: mono, size: 47, tracking: 0.074, color: hi })
    drawText(c, max.toLocaleString('en-US') + ' commits', 682, line + 39, {
      face: grotesk,
      size: 56,
      maxWidth: 343,
      tracking: -0.024,
      color: white,
    })
  }

  const files: Shot = ({ ctx: c, height: h }, t) => {
    const teal = '#07342d'

    c.fillStyle = '#b8f5de'
    c.fillRect(0, 0, 1080, h)
    const count = String(stats.projects)

    const heading = h * 0.183

    drawText(c, 'New public', 58, heading - 80, {
      face: grotesk,
      size: 164,
      tracking: -0.036,
      color: teal,
    })
    drawText(c, 'repositories', 58, heading + 83, {
      face: grotesk,
      size: 164,
      tracking: -0.036,
      color: teal,
    })
    const p = t * turn

    const layers = Math.max(1, Math.min(stats.projects, 32))

    for (let i = 0; i < layers; i++) {
      const u = layers === 1 ? 0.5 : i / (layers - 1)

      c.save()
      c.translate(539 + 110 * (u - 0.5), h * 0.635 + 75 * (u - 0.5))
      c.rotate((u - 0.5) * (0.96 + 0.32 * sin(p)) + 0.17 * cos(p))
      c.beginPath()
      c.roundRect(-341, -253, 294, 135, 31)
      c.fillStyle = i === layers - 1 ? teal : `hsl(${105 + 63 * u}, 88%, ${84 - u * 40}%)`
      c.fill()
      c.beginPath()
      c.roundRect(-341, -190, 682, 465, 30)
      c.fill()
      if (i === layers - 1) {
        drawText(c, count, 0, 45, {
          face: grotesk,
          size: 399,
          maxWidth: 567,
          maxHeight: 300,
          color: white,
          align: 'center',
          tracking: -0.036,
        })
      }

      c.restore()
    }

    print(c)
  }

  return [yearbook, bars, clock, files]
}

// These cuts are specific to this edit. The engine only knows the frame number.
function edit(shots: Shot[], starts: number[], still = 0.39): Film {
  return {
    posters: shots.map((shot) => (surface) => shot(surface, still)),
    frame(surface) {
      const { ctx: c, seconds, width, height } = surface
      const i = starts.filter((time) => time <= seconds).length - 1
      const end = starts[i + 1] ?? 30
      const lead = 0.77

      function draw(j: number) {
        c.save()
        const from = starts[j] - (j ? lead : 0)

        shots[j](surface, (seconds - from) / ((starts[j + 1] ?? 30) - from))
        c.restore()
      }

      draw(i)
      if (i + 1 === shots.length || seconds < end - lead) {
        return
      }

      const f = ease(1 - (end - seconds) / lead)

      c.save()
      c.beginPath()
      if (i === 0) {
        c.arc(540, height * 0.57, f * height, 0, turn)
      } else if (i === 1) {
        const edge = height - (height + 540) * f

        c.moveTo(0, edge + 540)
        c.lineTo(width, edge)
        c.lineTo(width, height)
        c.lineTo(0, height)
      } else {
        for (let j = 0; j < 12; j++) {
          c.rect(j * 90, 0, 91, height * ease(f * 2 - j / 12))
        }
      }

      c.clip()
      draw(i + 1)
      c.restore()
    },
  }
}

export default ((input) => [
  edit([radio, drive, drift, tape], [0, 6.4, 15.2, 22]),
  edit(numbers(input), [0, 8.5, 15, 23.5], 0.68),
]) satisfies Director
