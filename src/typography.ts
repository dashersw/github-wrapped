import type { SKRSContext2D } from '@napi-rs/canvas'

export interface Lettering {
  /** A registered family or alias for one specific cut of a typeface. */
  face: string
  size: number
  color: SKRSContext2D['fillStyle']
  align?: 'left' | 'center' | 'right'
  /** Extra spacing in em, relative to the final size. */
  tracking?: number
  maxWidth?: number
  maxHeight?: number
  /** Space between the visible ink of adjacent lines, in em. */
  gap?: number
}

// The artist chooses the breaks once. Never rewrap in the middle of a move.
// Use one font size for the block, even for lines of very different lengths.
export function drawText(
  ctx: SKRSContext2D,
  text: string | readonly string[],
  x: number,
  centerY: number,
  {
    face,
    size,
    color,
    align = 'left',
    tracking = 0,
    gap = 0.1,
    maxWidth = Infinity,
    maxHeight = Infinity,
  }: Lettering,
) {
  const lines = typeof text === 'string' ? text.split(/\r\n?|\n/) : text

  if (
    !lines.length ||
    lines.some((line) => !line.trim() || /[\n\r]/.test(line)) ||
    !Number.isFinite(size) ||
    size <= 0 ||
    !(maxWidth > 0) ||
    !(maxHeight > 0)
  ) {
    throw new Error('Provide visible text, a positive font size and positive bounds.')
  }

  if (!(Number.isFinite(gap) && gap >= 0)) {
    throw new Error('Choose a finite, nonnegative gap between lines.')
  }

  ctx.save()
  try {
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const anchor = { left: 0, center: 0.5, right: 1 }[align]

    while (size > 0) {
      ctx.font = `${size}px "${face}"`
      ctx.letterSpacing = size * tracking + 'px'
      const metrics = lines.map((line) => ctx.measureText(line))
      const widths = metrics.map((m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight)
      const heights = metrics.map((m) => m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)
      const width = Math.max(...widths)
      const height = heights.reduce((a, b) => a + b, 0) + (lines.length - 1) * size * gap

      if (width <= maxWidth && height <= maxHeight) {
        const left = x - width * anchor
        const top = centerY - height / 2
        let y = top

        ctx.fillStyle = color

        for (const [i, line] of lines.entries()) {
          const m = metrics[i]

          ctx.fillText(
            line,
            x - widths[i] * anchor + m.actualBoundingBoxLeft,
            y + m.actualBoundingBoxAscent,
          )
          y += heights[i] + size * gap
        }

        return { size, left, top, width, height }
      }

      // Remeasure after rounding because hinting changes the ink bounds.
      size = Math.min(size - 1, Math.floor(size * Math.min(maxWidth / width, maxHeight / height)))
    }

    throw new Error('Text cannot fit at a readable size. Reflow the line or give it more room.')
  } finally {
    ctx.restore()
  }
}
