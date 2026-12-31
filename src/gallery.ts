import { createCanvas } from '@napi-rs/canvas'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import direct from '../examples/director.ts'
import issue from '../examples/issue.ts'
import { story, poster } from './director.ts'
import { demo, monthlyTotals } from './cards.ts'
import { animate, collections } from './presets.ts'
import type { Motion } from './presets.ts'
import { themes, themeNames, resolveTheme } from './themes.ts'

const year = 2026
const data = demo(year)
const { days } = data
const covers = (await issue(story(data, year, '@studio', true))).flatMap((f) => f.posters ?? [])
const wall = createCanvas(1600, 500 * Math.ceil(covers.length / 4))

for (const [i, draw] of covers.entries()) {
  const item = await poster(draw)

  wall.getContext('2d').drawImage(item, 400 * (i % 4), 500 * Math.floor(i / 4), 400, 500)
}

writeFileSync('docs/issue.jpg', wall.toBuffer('image/jpeg', 96))
const preview = createCanvas(1600, 1000)
const films = direct(story(data, year, 'Demo', true))

for (const [row, film] of films.entries()) {
  for (const [col, draw] of (film.posters ?? []).entries()) {
    const item = await poster(draw)

    preview.getContext('2d').drawImage(item, 400 * col, row * 500, 400, 500)
  }
}

writeFileSync('docs/preview.jpg', preview.toBuffer('image/jpeg', 96))
const months = monthlyTotals(days, year)
const swatches = createCanvas(1440, 160 * Math.ceil(themeNames.length / 4))
const sw = swatches.getContext('2d')

themeNames.forEach((name, i) => {
  const { paper, ink, primary, secondary, highlight } = themes[name]

  sw.save()
  sw.translate(360 * (i % 4), Math.floor(i / 4) * 160)
  sw.fillStyle = paper
  sw.fillRect(0, 0, 360, 160)
  sw.fillStyle = ink
  sw.font = 'bold 34px Menlo,monospace'
  sw.fillText(name, 28, 58)

  for (const [j, color] of [ink, primary, secondary, highlight].entries()) {
    sw.fillStyle = color
    sw.beginPath()
    sw.roundRect(28 + 77 * j, 87, 72, 44, 22)
    sw.fill()
  }

  sw.restore()
})
writeFileSync('docs/themes.png', swatches.toBuffer('image/png'))

for (const [group, [name, set]] of Object.entries(collections).entries()) {
  const items = Object.keys(set) as Motion[]
  const width = 1000
  const height = Math.ceil(items.length / 5) * 160
  const canvas = createCanvas(width, height)
  const c = canvas.getContext('2d')
  const frames: Buffer[] = []

  for (let frame = 0; frame < 36; frame++) {
    items.forEach((kind, i) => {
      const colors = resolveTheme('auto', group * 3 + i * 5)
      const { paper: bg, ink: fg } = colors

      c.save()
      c.translate((i % 5) * 200, Math.floor(i / 5) * 160)
      c.fillStyle = bg
      c.fillRect(0, 0, 200, 160)
      c.fillStyle = fg
      c.font = 'bold 20px sans-serif'
      c.textAlign = 'center'
      c.fillText(kind, 100, 148)
      c.beginPath()
      c.rect(0, 0, 200, 118)
      c.clip()
      c.translate(100, 59)
      c.scale(200 / 1080, 200 / 1080)
      animate(kind, { ctx: c, t: frame / 36, colors, days, months })
      c.restore()
    })
    frames.push(Buffer.from(canvas.data()))
  }

  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-threads',
      '1',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      width + 'x' + height,
      '-r',
      '12',
      '-i',
      'pipe:0',
      '-filter_complex_threads',
      '1',
      '-filter_complex',
      'split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=none',
      '-loop',
      '0',
      'docs/motion-' + name + '.gif',
    ],
    { input: Buffer.concat(frames) },
  )
}
