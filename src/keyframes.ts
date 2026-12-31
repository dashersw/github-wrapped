type Pose<Values extends number[]> = readonly [at: number, ...values: Values]

type Channels<Values extends number[]> = { [K in keyof Values]: number }

// A path through measured poses. A shared time holds the relationship between
// channels, e.g. the edges and focus of a crop. Use separate paths for accents.
export function keyframes<Values extends [number, ...number[]]>(
  first: Pose<Values>,
  second: Pose<Channels<Values>>,
  ...rest: Pose<Channels<Values>>[]
) {
  const keys = [first, second, ...rest]
  const width = first?.length

  for (const [i, pose] of keys.entries()) {
    if (
      !Array.isArray(pose) ||
      width < 2 ||
      pose.length !== width ||
      !Array.from(pose).every(Number.isFinite) ||
      (i > 0 && pose[0] <= keys[i - 1][0])
    ) {
      throw new Error('Use two or more equal-length poses with increasing times and finite values.')
    }
  }

  const times = keys.map(([at]) => at)
  const points = keys.map(([, ...values]) => values)
  const last = keys.length - 1

  // Shape-preserving cubic Hermite interpolation. At a through point, the
  // weighted harmonic mean maintains velocity even with uneven cue spacing.
  // Rest at the ends, on a hold, or where a channel reverses direction.
  const velocities = points.map((point, i) =>
    point.map((value, j) => {
      if (i === 0 || i === last) {
        return 0
      }

      const left = times[i] - times[i - 1]
      const right = times[i + 1] - times[i]
      const before = (value - points[i - 1][j]) / left
      const after = (points[i + 1][j] - value) / right

      if (before * after <= 0) {
        return 0
      }

      return (3 * (left + right)) / ((2 * right + left) / before + (right + 2 * left) / after)
    }),
  )

  return (time: number): Channels<Values> => {
    if (!Number.isFinite(time)) {
      throw new Error('Sample the path at a finite time.')
    }

    const end = times.findIndex((t) => t >= time)

    if (end <= 0 || times[end] === time) {
      return [...points[end < 0 ? last : end]] as Channels<Values>
    }

    const i = end - 1
    const duration = times[end] - times[i]
    const t = (time - times[i]) / duration
    const eased = t * t * (3 - 2 * t)

    return points[i].map((start, j) => {
      const advance = (1 - t) * velocities[i][j] - t * velocities[end][j]

      return start + (points[end][j] - start) * eased + t * (1 - t) * duration * advance
    }) as Channels<Values>
  }
}
