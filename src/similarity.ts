import type { Ink } from './composition.ts'

// Compare the contours of artwork without the trim, lettering and most
// caption plates. Each pixel contributes to the four nearest grid points.
// This tolerates a rescaled drawing, a different palette and a new position.
const cells = 28

export function outline(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  type: readonly Ink[],
) {
  const xs: number[] = []
  const ys: number[] = []
  const trim = Math.round(height * 0.09)

  for (let y = trim; y < height - trim; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = (y * width + x) * 4
      let edge = false

      for (let channel = i; channel < i + 3; channel++) {
        if (
          Math.abs(pixels[channel] - pixels[channel + 4]) >= 65 ||
          Math.abs(pixels[channel] - pixels[channel + width * 4]) >= 65
        ) {
          edge = true
          break
        }
      }

      if (!edge) {
        continue
      }

      const cx = ((x + 0.5) * 1080) / width
      const cy = ((y + 0.5) * 1920) / height

      if (
        type.some(
          (r) => Math.abs(cx - r.x) <= r.width / 2 + 39 && Math.abs(cy - r.y) <= r.height / 2 + 35,
        )
      ) {
        continue
      }

      xs.push(x)
      ys.push(y)
    }
  }

  if (xs.length < 90) {
    return
  }

  // Trim a few stray marks at either end before normalizing the bounds.
  const sorted = xs.slice().sort((a, b) => a - b)
  const low = Math.floor(xs.length * 0.02)
  const high = xs.length - 1 - low
  const dx = sorted[high] - sorted[low]
  const dy = ys[high] - ys[low]

  if (dx < 32 || dy < 24) {
    return
  }

  const density = new Float32Array(cells * cells)

  for (let i = 0; i < xs.length; i++) {
    const x = ((xs[i] - sorted[low]) * (cells - 3)) / dx + 1
    const y = ((ys[i] - ys[low]) * (cells - 3)) / dy + 1

    if (x < 0 || x >= cells - 1 || y < 0 || y >= cells - 1) {
      continue
    }

    const left = Math.floor(x)
    const top = Math.floor(y)

    for (let u = left; u <= left + 1; u++) {
      for (let v = top; v <= top + 1; v++) {
        density[u + v * cells] += (1 - Math.abs(u - x)) * (1 - Math.abs(v - y))
      }
    }
  }

  const magnitude = Math.sqrt(density.reduce((sum, d) => sum + d * d, 0))

  return density.map((d) => d / magnitude)
}

type Outline = ReturnType<typeof outline>

function overlap(a: Outline, b: Outline) {
  if (!a || !b) {
    return 0
  }

  let sum = 0

  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i]
  }

  return sum
}

// Similarity is a prompt for the editor. A genuine link between two
// stories may warrant the same picture. A shared landing alone is weak.
export function similarShots<T extends { reel: number; cue: number; shapes: Outline[] }>(
  shots: T[],
) {
  const pairs: { left: T; right: T; score: number }[] = []

  for (let i = 0; i < shots.length; i++) {
    for (let j = i + 1; j < shots.length; j++) {
      const left = shots[i]
      const right = shots[j]
      const [turn, action, land] = left.shapes.map((shape, k) => overlap(shape, right.shapes[k]))
      const score = (turn + action + 2 * land) / 4

      // Neighboring shots read as a repeat even with more variation in
      // the drawing. Keep the same minimum agreement across all three poses.
      const nearby = left.reel === right.reel && Math.abs(left.cue - right.cue) <= 2

      if (Math.min(turn, action, land) >= 0.75 && score >= (nearby ? 0.77 : 0.85)) {
        pairs.push({ left, right, score })
      }
    }
  }

  // Give space to separate motifs before matching the same subject again.
  const used = new Set<T>()

  return pairs
    .sort((a, b) => b.score - a.score)
    .filter(({ left, right }) => {
      if (used.has(left) || used.has(right)) {
        return false
      }

      used.add(left)
      used.add(right)

      return true
    })
}
