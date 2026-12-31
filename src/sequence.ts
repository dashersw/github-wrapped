import type { Film, Frame, Surface } from './director.ts'
import { fps, frames, shotStarts, type Chapter, type Cue } from './series.ts'

export interface ShotFrame extends Frame {
  /** Recompose the same live layers for the print surface when true. */
  print: boolean
  /** Time within this shot. The inherited frame, seconds and progress follow the entire film. */
  localFrame: number
  elapsed: number
  duration: number
  /** 0 on the first frame and 1 on the last. A single-frame shot receives 0. */
  t: number
}

type Draw = (frame: ShotFrame) => void | Promise<void>

export interface Shot extends Cue {
  draw: Draw
  /** Design a separate print, or restage the shot at a local time from 0 to 1. */
  poster: ((surface: Surface) => void | Promise<void>) | { t: number }
}

interface Sequence {
  title: string
  kind?: Chapter['kind']
  music?: string
  opening?: Draw
  shots: readonly Shot[]
  /** Optional continuous foreground, e.g. a thread carried across cuts. -1 is the opening. */
  overlay?: (frame: ShotFrame, index: number) => void | Promise<void>
}

/** Use the same local clock for an isolated drawing and the final cut. */
export function shotFrame(frame: Frame, start: number, length: number, print: boolean): ShotFrame {
  const localFrame = frame.frame - start

  return {
    ...frame,
    print,
    localFrame,
    t: localFrame / Math.max(1, length - 1),
    elapsed: localFrame / frame.fps,
    duration: length / frame.fps,
  }
}

// Each shot owns its entire composition. Only the clock, routing and cue
// metadata live here. Access by frame number lets proofs seek in any order.
export function sequence({
  title,
  kind = 'stories',
  music,
  opening,
  shots,
  overlay,
}: Sequence): Film {
  const starts = shotStarts(shots)
  const needsOpening = starts[0] > 0

  if (needsOpening !== Boolean(opening)) {
    throw new Error('Supply an opening exactly when the first shot starts after zero.')
  }

  const lengthOf = (index: number) => (starts[index + 1] ?? frames) - (starts[index] ?? 0)

  async function paint(frame: Frame, index: number, print: boolean) {
    const tick = shotFrame(frame, starts[index] ?? 0, lengthOf(index), print)
    const draw = index < 0 ? opening! : shots[index].draw

    await draw(tick)
    await overlay?.(tick, index)
  }

  const posters = shots.map(({ poster }, index) => {
    if (typeof poster === 'function') {
      return poster
    }

    const t = poster?.t

    if (!Number.isFinite(t) || t < 0 || t > 1) {
      throw new Error(`Shot ${index + 1} needs a poster function or a poster time from 0 to 1.`)
    }

    // Select an actual pose on this shot's clock, never the first frame of
    // the next cue. The artist redraws at print dimensions without scaling.
    const frame = starts[index] + Math.round((lengthOf(index) - 1) * t)

    return (surface: Surface) =>
      paint(
        {
          ...surface,
          frame,
          fps,
          frames,
          seconds: frame / fps,
          progress: frame / (frames - 1),
          trackText: surface.trackText ?? ((_, draw) => draw()),
        },
        index,
        true,
      )
  })

  return {
    chapter: {
      title,
      kind,
      cues: shots.map(({ at, layout, motion, product }) => ({ at, layout, motion, product })),
    },
    music,
    posters,
    async frame(frame) {
      let index = starts.length - 1

      while (index >= 0 && frame.frame < starts[index]) {
        index--
      }

      await paint(frame, index, false)
    },
  }
}
