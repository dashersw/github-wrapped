import type { Film } from './director.ts'
import type { Config } from './types.ts'

export interface Chapter {
  title: string
  kind: 'stories' | 'stats'
  /** Seconds into the reel, one entry per poster. */
  cues: readonly Cue[]
}

export interface Cue {
  at: number
  product?: string
  /** Author-defined families. Reuse a name whenever the composition or action recurs. */
  layout: string
  motion: string
}

export const fps = 30
const seconds = 30

export const frames = fps * seconds

// Avoid pushing an exact decimal frame boundary one frame late. For example,
// 8.3 * 30 evaluates to 249.00000000000003. Still round subframes upward.
export function startFrame(time: number) {
  const raw = time * fps

  return Math.ceil(raw - Math.abs(raw) * Number.EPSILON)
}

// Keep the planner, drawing clock and proof in agreement.
export function shotStarts(cues: readonly Pick<Cue, 'at'>[], reel?: number) {
  const starts = cues.map((cue) => startFrame(cue?.at))

  if (
    !starts.length ||
    starts.some(
      (start, i) =>
        !Number.isFinite(cues[i]?.at) || cues[i].at < 0 || start >= (starts[i + 1] ?? frames),
    )
  ) {
    const target = reel === undefined ? 'the film' : 'reel ' + reel

    throw new Error('Cue times must advance within the 30 seconds of ' + target + '.')
  }

  return starts
}

function key(name: string) {
  return typeof name === 'string' ? name.trim().normalize('NFC').toLowerCase() : ''
}

// Only public product names belong in this local inventory. Never fetch a URL
// supplied in the config or print a source in an error.
export function productIndex(products: Config['products']) {
  if (!Array.isArray(products)) {
    throw new Error(
      'Research the year and set products in the local config. Use [] if none shipped.',
    )
  }

  const names = new Map<string, number>()

  for (const [i, item] of products.entries()) {
    const id = key(item?.name)
    const source = item?.source
    const url = typeof source === 'string' && URL.canParse(source) ? new URL(source) : null

    if (!id || names.has(id)) {
      throw new Error('Use distinct public product names. Check entry ' + (i + 1) + '.')
    }

    if (
      source !== 'user-confirmed' &&
      (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password)
    ) {
      throw new Error('Provide a public source URL or user-confirmed for product ' + (i + 1) + '.')
    }

    names.set(id, i + 1)
  }

  return names
}

function checkDirection(cues: readonly Cue[], reel: number) {
  for (const [field, minimum] of [
    ['layout', 4],
    ['motion', 3],
  ] as const) {
    const families = cues.map((cue) => key(cue[field]))

    if (families.some((name, i) => !name || name === families[i - 1])) {
      throw new Error(
        'Name each ' + field + ' and vary it between consecutive shots in reel ' + reel + '.',
      )
    }

    if (new Set(families).size < Math.min(cues.length, minimum)) {
      throw new Error('Vary the ' + field + ' across reel ' + reel + '. Review its storyboard.')
    }
  }
}

// A deliberately shared meter can work. Invite a listening pass if most
// chapters cut at the very same moments, without enforcing random offsets.
function compareTiming(stories: number[][]) {
  for (const row of stories) {
    if (row.length < 4) {
      continue
    }

    const matches = stories.flatMap((starts, i) =>
      starts.length === row.length && starts.every((f, k) => Math.abs(f - row[k]) <= 3)
        ? [i + 1]
        : [],
    )

    if (matches.length >= 3 && matches.length * 3 >= stories.length * 2) {
      console.warn(
        'Story reels ' +
          matches.join(', ') +
          ' share the same cut times within 0.1s. ' +
          'Listen to each score and set the reveals to its phrasing. Use npm run accents to find likely attacks.',
      )

      return
    }
  }
}

export function checkSeries(films: readonly Film[], products: ReadonlyMap<string, number>) {
  if (films.length < 2) {
    throw new Error('Make separate 30-second story reels and a final stats reel.')
  }

  const titles = new Set<string>()
  const covered = new Set<string>()
  const stories: number[][] = []

  for (const [i, film] of films.entries()) {
    const chapter = film?.chapter
    const title = key(chapter?.title ?? '')
    const last = i === films.length - 1

    if (!chapter || !title || titles.has(title) || chapter.kind !== (last ? 'stats' : 'stories')) {
      throw new Error(
        'Give every story reel a unique chapter title and end with one stats chapter.',
      )
    }

    titles.add(title)

    const { cues } = chapter

    if (!Array.isArray(cues) || !cues.length || cues.length !== film.posters?.length) {
      throw new Error('Supply one poster per timed story beat in reel ' + (i + 1) + '.')
    }

    const starts = shotStarts(cues, i + 1)

    if (!last) {
      stories.push(starts)
    }

    for (const [j, cue] of cues.entries()) {
      if (cue.product === undefined) {
        continue
      }

      const id = key(cue.product)

      if (last || !products.has(id)) {
        throw new Error('Schedule inventoried products in story chapters before the stats finale.')
      }

      if ((cues[j + 1]?.at ?? seconds) - cue.at < 3) {
        throw new Error('Allow each product at least three seconds. Add another reel if needed.')
      }

      covered.add(id)
    }

    checkDirection(cues, i + 1)
  }

  const missing = [...products].filter(([id]) => !covered.has(id)).map(([, number]) => number)

  if (missing.length) {
    throw new Error('Missing product scenes for inventory entries ' + missing.join(', ') + '.')
  }

  compareTiming(stories)
}
