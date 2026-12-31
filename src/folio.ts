import type { ShotFrame } from './sequence.ts'
import type { scoreMotion } from './accents.ts'
import { face } from './faces.ts'
import { drawText } from './typography.ts'
import { grain } from './press.ts'

type Page = Pick<ShotFrame, 'ctx' | 'height' | 'print' | 'frame' | 'progress'>

interface Issue {
  handle: string
  year: number
  title: string
  volume: number
  count: number
  ink: string
  /** Optional solid stock for artwork that extends through the margins. */
  paper?: string
  /** Set to zero when the image already has a print texture. */
  texture?: number
  /** The waveform follows the actual edit, sampled at the absolute frame. */
  score?: ReturnType<typeof scoreMotion>
}

/** Top and bottom edges of the available art. Bleed left and right freely. */
export function liveArea({ height, print }: Pick<Page, 'height' | 'print'>) {
  return { top: print ? 95 : 188, bottom: height - (print ? 95 : 169) }
}

// Signature, spine and progress, drawn after the art. No layout, type or
// movement is prescribed inside the live area. -1 is the opening.
export function folio(
  page: Page,
  index: number,
  { handle, year, title, volume, count, ink, paper, texture = 0.052, score }: Issue,
) {
  const { ctx: c, height, print, frame, progress } = page
  const { top, bottom } = liveArea(page)
  const pad = (n: number) => String(n).padStart(2, '0')

  if (
    ![volume, count, index].every(Number.isInteger) ||
    count < 1 ||
    volume < 1 ||
    index < -1 ||
    index >= count
  ) {
    throw new Error(
      'Use a positive volume and shot count, with a matching shot index or -1 for the opening.',
    )
  }

  if (
    ![height, progress, frame, year, texture].every(Number.isFinite) ||
    progress < 0 ||
    progress > 1 ||
    !Number.isInteger(year) ||
    !Number.isInteger(frame) ||
    frame < 0 ||
    !handle.trim() ||
    !title.trim() ||
    !ink.trim() ||
    texture < 0 ||
    texture > 1 ||
    c.canvas.width !== 1080 ||
    height !== c.canvas.height ||
    height !== (print ? 1350 : 1920)
  ) {
    throw new Error(
      'Use a film or print surface, visible labels, a reel frame and progress and grain from 0 to 1.',
    )
  }

  c.save()
  try {
    c.resetTransform()
    if (paper) {
      c.fillStyle = paper
      c.fillRect(0, 0, 1080, top)
      c.fillRect(0, bottom, 1080, height - bottom)
    }

    const mono = face('spaceMono')

    c.fillStyle = ink
    const x = 54
    const right = 1080 - x
    const width = right - x
    const y = top - (print ? 40 : 43)

    drawText(c, handle, x, y, {
      face: face('interTight'),
      color: ink,
      size: 37,
      tracking: -0.02,
      maxWidth: 475,
    })
    drawText(c, 'GITHUB WRAPPED    /    ' + year, right, y, {
      face: mono,
      color: ink,
      size: 29,
      tracking: -0.035,
      align: 'right',
      maxWidth: 452,
    })
    c.fillRect(x, top - 3, width, 3)
    c.fillRect(x, bottom, width, 3)

    const foot = bottom + (print ? 41 : 44)

    drawText(c, 'VOL. ' + pad(volume) + '   /   ' + title.toUpperCase(), x, foot, {
      face: mono,
      color: ink,
      size: 27,
      tracking: -0.032,
      maxWidth: 708,
    })
    drawText(c, index === -1 ? '00:30' : pad(index + 1) + '  /  ' + pad(count), right, foot, {
      face: mono,
      color: ink,
      size: 27,
      align: 'right',
      tracking: -0.03,
      maxWidth: 230,
    })

    if (!print) {
      const samples = 64

      // Each bar is a frame. The right edge is now. With no recording,
      // use the chapter's divisions as a strip of registration marks.
      for (let j = 0; j < samples; j++) {
        const age = samples - 1 - j
        const sample = score && frame >= age ? score(frame - age) : undefined
        const length = sample
          ? 8 + Math.round(46 * sample.attack + 10 * sample.middle + 6 * sample.bass)
          : score
            ? 8
            : Math.floor((j * count) / samples) !== Math.floor(((j - 1) * count) / samples)
              ? 36
              : 13

        c.fillRect(
          x + Math.round((j * (width - 7)) / (samples - 1)),
          72 - Math.floor(length / 2),
          7,
          length,
        )
      }

      c.fillRect(x, bottom + 101, Math.round(progress * width), 7)
    }

    grain(c, texture)
  } finally {
    c.restore()
  }
}
