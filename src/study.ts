// Resolve one shot at full resolution before committing to a whole series.
// The lower strip comes from the actual demo clock, including its 4:5 design.
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import issue from '../examples/issue.ts'
import { demo } from './cards.ts'
import { drawFrame, story, type Story, type Surface } from './director.ts'
import { face } from './faces.ts'
import { shotFrame, type ShotFrame } from './sequence.ts'
import { frames, shotStarts, startFrame } from './series.ts'
import { drawText } from './typography.ts'

export type Study = (frame: ShotFrame, story: Story) => void | Promise<void>

type Drawing = {
  default: Study
  poster?: (page: Surface, story: Story) => void | Promise<void>
}

type Render = (canvas: Canvas, t: number, print: boolean) => Promise<void>

const references = [
  'swish',
  'solo',
  'birdcall',
  'afterglow',
  'airmail',
  'night-line',
  'hour',
  'day',
  'streak',
  'projects',
  'month',
  'commits',
]

async function example(data: Story, name: string): Promise<Render> {
  const index = references.indexOf(name)

  if (index < 0) {
    throw new Error('Choose a reference with --against from ' + references.join(', ') + '.')
  }

  const films = await issue(data)
  const which = index % 6
  const film = films[Math.floor(index / 6)]
  const starts = shotStarts(film.chapter!.cues)
  const start = starts[which]
  const count = (starts[which + 1] ?? frames) - start

  return async (canvas, t, print) => {
    if (print) {
      const { width, height } = canvas
      const ctx = canvas.getContext('2d')

      ctx.reset()
      await film.posters![which]({ ctx, width, height })

      return
    }

    await drawFrame(film.frame, canvas, start + Math.round(t * (count - 1)))
  }
}

async function strip(sheet: Canvas, y: number, name: string, paint: Render) {
  const c = sheet.getContext('2d')
  const video = createCanvas(1080, 1920)
  const page = createCanvas(1080, 1350)
  const text = { face: face('spaceMono'), size: 22, color: '#ffefdc' }
  const stills = [0, 0.34, 0.64, 1, 0.95]

  drawText(c, name, 25, y + 27, { ...text, color: '#ebfa50', maxWidth: 263 })

  for (const [j, label] of ['ACTION', 'REVEAL', 'LANDING', 'PRINT'].entries()) {
    drawText(c, label, 301 + 276 * j, y + 27, text)
  }

  for (const [j, position] of stills.entries()) {
    const print = j === 4
    const paper = print ? page : video

    await paint(paper, position, print)
    c.drawImage(paper, 24 + j * 276, y + 54, 270, print ? 338 : 480)
  }

  const hints =
    y < 500
      ? ['Where did the type', 'land? What took', 'its place?']
      : ['Look at the scale,', 'edges and detail.', 'What changed?']

  for (const [i, hint] of hints.entries()) {
    drawText(c, hint, 1130, y + 419 + 32 * i, { ...text, size: 18 })
  }
}

export async function compareStudy(
  drawing: Drawing,
  data: Story,
  against = 'afterglow',
  seconds = 4,
) {
  const length = startFrame(seconds)

  if (!Number.isFinite(seconds) || length < 2 || length > frames) {
    throw new Error('Pick a duration of at least two frames and at most 30 seconds.')
  }

  if (
    typeof drawing.default !== 'function' ||
    (drawing.poster !== undefined && typeof drawing.poster !== 'function')
  ) {
    throw new Error(
      'Default-export a shot drawing function. An optional poster export must be a function.',
    )
  }

  const reference = await example(data, against)
  const sheet = createCanvas(1422, 1128)
  const c = sheet.getContext('2d')

  c.fillStyle = '#1c1a19'
  c.fillRect(0, 0, sheet.width, sheet.height)
  c.imageSmoothingQuality = 'high'

  await strip(sheet, 3, 'YOUR DRAWING', async (canvas, t, print) => {
    const index = Math.round((length - 1) * t)

    await drawFrame(
      (frame) =>
        print && drawing.poster
          ? drawing.poster(frame, data)
          : drawing.default(shotFrame(frame, 0, length, print), data),
      canvas,
      index,
    )
  })
  await strip(sheet, 563, 'REF  /  ' + against.toUpperCase(), reference)

  return sheet
}

async function main() {
  const string = { type: 'string' } as const
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: string, year: string, against: string, seconds: string },
  })
  const year = Number(v.year ?? new Date().getFullYear())
  const dest = v.out ?? 'study.jpg'

  if (positionals.length !== 1 || !/\.jpe?g$/i.test(dest)) {
    throw new Error('Run npm run study -- shot.ts --against swish --out shot.jpg')
  }

  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error('Invalid study year.')
  }

  const draft = await import(pathToFileURL(resolve(positionals[0])).href)
  const sheet = await compareStudy(
    draft,
    story(demo(year), year, '@studio', true),
    v.against,
    Number(v.seconds ?? 4),
  )

  writeFileSync(dest, sheet.toBuffer('image/jpeg', 96), { flag: 'wx' })
  console.log('Open ' + dest + '. Compare the gesture, scale and finish before extending the edit.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
