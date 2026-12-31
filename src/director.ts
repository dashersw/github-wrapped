import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { setImmediate } from 'node:timers/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { facts, monthlyTotals } from './cards.ts'
import type { SKRSContext2D } from '@napi-rs/canvas'
import type { Fact } from './cards.ts'
import { checkSeries, fps, frames, shotStarts, type Chapter } from './series.ts'
import { observeArtwork } from './art-motion.ts'
import { peakCopy } from './figures.ts'
import { panelScale } from './framing.ts'
import { cellHeight, cellWidth, openingStrip, samples } from './storyboard.ts'
import { finaleProblem, type Composition } from './composition.ts'
import {
  checkRhythm,
  observeText,
  printProblems,
  ShotMotion,
  type TrackText,
} from './text-motion.ts'
import type { Config, Stats } from './types.ts'
import type { Output } from './studio.ts'

export interface Surface {
  ctx: SKRSContext2D
  width: number
  height: number
  trackText?: TrackText
}

export interface Frame extends Surface {
  frame: number
  frames: number
  fps: number
  seconds: number
  progress: number
  /** Group custom or changing lettering into a stable, measurable role. */
  trackText: TrackText
}

export interface Story {
  year: number
  handle: string
  stats: Readonly<Pick<Stats, 'projects' | 'repos' | 'orgs'>> & {
    readonly private?: number
    readonly personalPrivateRepos?: number
    readonly days: readonly number[]
    readonly hours: readonly number[]
    readonly months: readonly number[]
  }
  facts: readonly Readonly<Fact>[]
  config: Readonly<Config>
}

type Draw<T> = (surface: T) => void | Promise<void>

export interface Film {
  chapter?: Chapter
  posters?: readonly Draw<Surface>[]
  frame: Draw<Frame>
  music?: string
}

export type Director = (story: Story) => readonly Film[] | Promise<readonly Film[]>

export async function loadDirector(path: string): Promise<Director> {
  const { default: direct } = await import(pathToFileURL(resolve(path)).href)

  if (typeof direct !== 'function') {
    throw new Error('A director module must default-export a function.')
  }

  return direct
}

export function story(
  data: Stats,
  year: number,
  handle: string,
  includePrivate: boolean,
  config: Config = {},
): Story {
  const stats = Object.freeze({
    projects: data.projects,
    ...(data.repos === undefined ? {} : { repos: data.repos, orgs: data.orgs }),
    ...(includePrivate ? { private: data.private } : {}),
    ...(includePrivate && data.personalPrivateRepos !== undefined
      ? { personalPrivateRepos: data.personalPrivateRepos }
      : {}),
    days: Object.freeze([...data.days]),
    hours: Object.freeze([...data.hours]),
    months: Object.freeze(monthlyTotals(data.days, year)),
  })

  return { year, handle, stats, facts: facts(data, year, includePrivate), config }
}

export async function poster(draw: Draw<Surface>) {
  const canvas = createCanvas(1080, 1350)

  await draw({ ctx: canvas.getContext('2d'), width: canvas.width, height: canvas.height })

  return canvas
}

async function* stills(
  drawings: readonly Draw<Surface>[],
  facts?: Story['facts'],
  reel?: number,
  preview = false,
) {
  const peaks = facts && peakCopy(facts)
  const problems: string[] = []

  for (const [index, draw] of drawings.entries()) {
    if (!reel) {
      yield await poster(draw)
      continue
    }

    const canvas = createCanvas(1080, 1350)
    const capture = observeText(canvas, peaks?.read, true)

    await draw({
      ctx: canvas.getContext('2d'),
      width: canvas.width,
      height: canvas.height,
      trackText: capture.trackText,
    })
    problems.push(...printProblems(capture.finish(), 'Reel ' + reel + ' poster ' + (index + 1)))
    peaks?.frame()
    peaks?.finish('Finale poster ' + (index + 1))
    yield canvas
  }

  if (problems.length) {
    if (preview) {
      console.warn(problems.join('\n'))
    } else {
      throw new Error(problems.join('\n'))
    }
  }
}

export async function drawFrame(
  draw: Draw<Frame>,
  canvas: Canvas,
  frame: number,
  trackText: TrackText = (_, paint) => paint(),
) {
  const { width, height } = canvas
  const ctx = canvas.getContext('2d')

  // Drop even an unbalanced save(), clip or transform from the previous shot.
  ctx.reset()
  await draw({
    ctx,
    width,
    height,
    frame,
    frames,
    fps,
    seconds: frame / fps,
    progress: frame / (frames - 1),
    trackText,
  })
}

// Exercise the real director on a separate canvas before writing the film.
// The contact sheet alone misses movement between its five samples.
async function checkMotion(
  draw: Draw<Frame>,
  chapter: Chapter,
  reel: number,
  facts?: Story['facts'],
) {
  const canvas = createCanvas(1080, 1920)
  const peaks = facts && peakCopy(facts)
  const capture = observeText(canvas, peaks?.read)
  const starts = shotStarts(chapter.cues, reel)
  const first = starts[0] > 0 ? -1 : 0
  const artwork = observeArtwork(canvas)
  const shots = []
  const problems: string[] = []

  for (let i = first; i < starts.length; i++) {
    const start = starts[i] ?? 0
    const end = starts[i + 1] ?? frames
    const margin = Math.floor((end - start) * 0.12)
    const motion = new ShotMotion()
    const location = 'Reel ' + reel + (i < 0 ? ' opener' : ' cue ' + (i + 1))

    for (let frame = start; frame < end; frame++) {
      try {
        await drawFrame(draw, canvas, frame, capture.trackText)
        motion.add(frame, capture.finish())
        peaks?.frame()
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error)

        problems.push(location + ' at frame ' + frame + '. ' + detail)
        throw new Error(problems.join('\n'), { cause: error })
      }

      const jump = artwork.finish(frame === start)

      if (jump) {
        problems.push(
          location +
            ' artwork jumps ' +
            jump +
            'px at frame ' +
            frame +
            '. Interpolate the anchor or keep it on one side for this shot.',
        )
      }

      // Let native pixel buffers from full-frame lettering checks be released.
      if ((frame + 1) % 8 === 0) {
        await setImmediate()
      }
    }

    peaks?.finish(location)
    try {
      const shot = motion.check(location, chapter.cues[i]?.product, margin)

      if (i >= 0) {
        shots.push(shot)
      }
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }

  if (shots.length === starts.length) {
    try {
      checkRhythm(shots, reel)
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }

  const positions = shots.map((shot) => shot.composition)

  if (chapter.kind === 'stats' && shots.length === starts.length) {
    const repeated = finaleProblem(positions)

    if (repeated) {
      problems.push(repeated)
    }
  }

  if (problems.length) {
    throw new Error(problems.join('\n'))
  }

  return chapter.kind === 'stories' ? positions : []
}

// Inspect the actual portrait timeline, including the last frames before each cut.
async function storyboard(
  draw: Draw<Frame>,
  chapter: Chapter,
  reel: number,
  positions?: Composition[],
  facts?: Story['facts'],
) {
  const starts = shotStarts(chapter.cues, reel)
  const canvas = createCanvas(1080, 1920)
  const peaks = positions && facts && peakCopy(facts)
  const capture = positions ? observeText(canvas, peaks?.read) : undefined
  const scale = positions && chapter.kind === 'stories' ? panelScale() : undefined
  const artwork = scale && observeArtwork(canvas, scale.record)
  const finale: Composition[] = []

  const opener = starts[0] > 0

  if (opener) {
    starts.unshift(0)
  }

  const sheet = createCanvas(samples.length * cellWidth, starts.length * cellHeight)
  const ctx = sheet.getContext('2d')

  ctx.fillStyle = '#242424'
  ctx.fillRect(0, 0, sheet.width, sheet.height)

  for (const [row, start] of starts.entries()) {
    const end = starts[row + 1] ?? frames
    const motion = new ShotMotion()
    const index = opener ? row - 1 : row

    for (const [col, t] of samples.entries()) {
      const frame = start + Math.floor((end - start) * t)

      try {
        await drawFrame(draw, canvas, frame, capture?.trackText)
        if (capture) {
          motion.add(col, capture.finish())
          artwork?.finish(true)
          scale?.sample()
          peaks?.frame()
        }
      } catch (error) {
        const label = index < 0 ? 'opener' : 'cue ' + (index + 1)
        const detail = error instanceof Error ? error.message : String(error)

        throw new Error(`Reel ${reel} ${label} at frame ${frame}. ${detail}`, { cause: error })
      }

      ctx.drawImage(
        canvas,
        col * cellWidth + 2,
        row * cellHeight + 2,
        cellWidth - 4,
        cellHeight - 4,
      )
    }

    const cue = chapter.cues[index]

    peaks?.finish('Finale ' + (index < 0 ? 'opener' : 'cue ' + (index + 1)))
    if (capture) {
      const position = motion.preview(cue?.product, (role, col) => {
        const label = index < 0 ? 'opener' : 'cue ' + (index + 1)
        const frame = start + Math.floor((end - start) * samples[col])

        console.warn(
          `Storyboard warning. Reel ${reel} ${label} ${role} may be obscured at frame ${frame}. Check contrast and foreground layers.`,
        )
      })

      const framing = scale?.finish()

      if (cue && chapter.kind === 'stories') {
        positions?.push({ ...position, framing })
      } else if (cue && chapter.kind === 'stats') {
        finale.push(position)
      }
    }
  }

  const repeated = finaleProblem(finale)

  if (repeated) {
    console.warn('Storyboard warning. ' + repeated)
  }

  return sheet
}

async function* timeline(draw: Draw<Frame>) {
  const canvas = createCanvas(1080, 1920)

  for (let frame = 0; frame < frames; frame++) {
    await drawFrame(draw, canvas, frame)
    yield canvas.data()
  }
}

export async function directFilms(
  direct: Director,
  input: Story,
  products?: ReadonlyMap<string, number>,
): Promise<Output[]> {
  const films = await direct(input)

  if (!Array.isArray(films) || !films.length) {
    throw new Error('Return an array of films from the director.')
  }

  if (products) {
    checkSeries(films, products)
  }

  return films.map((film: Film, index: number) => {
    const posters = film?.posters ?? []

    if (
      typeof film?.frame !== 'function' ||
      !Array.isArray(posters) ||
      posters.some((draw) => typeof draw !== 'function')
    ) {
      throw new Error(
        'Each film needs a frame function and optionally an array of poster functions.',
      )
    }

    const chapter = products && film.chapter
    const statsFacts = chapter?.kind === 'stats' ? input.facts : undefined
    const [cut, next = frames] = chapter ? shotStarts(chapter.cues, index + 1) : []

    return {
      posters: stills(posters, statsFacts, chapter ? index + 1 : undefined),
      reviewPrints: chapter ? () => stills(posters, statsFacts, index + 1, true) : undefined,
      reviewOpening: cut
        ? () => openingStrip(cut, next, (page, frame) => drawFrame(film.frame, page, frame))
        : undefined,
      frames: timeline(film.frame),
      music: film.music,
      checkMotion: chapter
        ? () => checkMotion(film.frame, chapter, index + 1, statsFacts)
        : undefined,
      review: chapter
        ? (positions?: Composition[]) =>
            storyboard(film.frame, chapter, index + 1, positions, statsFacts)
        : undefined,
    }
  })
}
