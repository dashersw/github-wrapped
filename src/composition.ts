// Positions of the visible ink, never the text or the user-supplied cue labels.
type Endpoints = readonly [number, number, number, number]

export type Ink = { x: number; y: number; width: number; height: number }

type Slide = { dx: number; dy: number; length: number }

type Placement = { edge: number; stays: boolean }

export type Composition = {
  /** Both lines settle on one centerline with little change of hierarchy. */
  stacked?: boolean
  /** Both words make only small adjustments, regardless of alignment. */
  confined?: boolean
  /** Centered lines peel apart horizontally as the display type shrinks. */
  split?: boolean
  /** Number of lines that keep most of their original scale and position relative to their own ink. */
  retained?: number
  /** Change of scale of a prominent screen or panel in the storyboard. */
  framing?: 'closer' | 'wider'
  /** Bounds of the visible lettering in each storyboard sample. */
  readings?: Ink[][]
  /** Paired ink centers across the shot, independent of the words, colors and cue labels. */
  staging?: number[]
  headline?: Endpoints
  caption?: Endpoints
  separated?: boolean
  slides?: { headline?: Slide; caption?: Slide }
  placement?: { headline?: Placement; caption?: Placement }
}

function staging(headline: Ink[], caption: Ink[]) {
  if (headline.length < 5 || caption.length < 5) {
    return
  }

  // Compare the body of the shot, including intermediate poses. A shared
  // opening and landing can frame entirely different actions in between.
  return [headline, caption].flatMap((line) =>
    [0, 0.25, 0.5, 0.75, 1].flatMap((t) => {
      const { x, y } = line[Math.round(t * (line.length - 1))]

      return [x, y]
    }),
  )
}

function endpoints(poses: Ink[]) {
  if (poses.length > 1) {
    const first = poses[0]
    const last = poses[poses.length - 1]

    return [first.x, first.y, last.x, last.y] as const
  }
}

function steady(a: number, b: number) {
  return Math.max(a, b) <= 1.3 * Math.min(a, b)
}

// Swapping a block above and below the artwork can conceal the same
// centered lettering in every shot. Compare both lines at the landing.
// Ignore shots that exchange space or appreciably change type scale.
function stacks(line: Ink[]) {
  if (line.length < 3 || Math.abs(line[line.length - 1].x - 540) > 64) {
    return false
  }

  const first = line[0]

  return line.every(
    ({ width, height, x, y }) =>
      width > height &&
      steady(first.width, width) &&
      steady(first.height, height) &&
      Math.abs(y - first.y) < 320 &&
      Math.abs(x - first.x) < 270,
  )
}

// Different edges, vertical type and independent easing can conceal an edit
// made entirely of small nudges. A wider move OR a change in hierarchy on
// either line suffices. Measure the full range, including the middle.
function confined(line: Ink[]) {
  if (line.length < 3) {
    return false
  }

  function range(key: keyof Ink) {
    const values = line.map((p) => p[key])

    return [Math.min(...values), Math.max(...values)] as const
  }

  const [left, right] = range('x')
  const [top, bottom] = range('y')
  const [narrow, wide] = range('width')
  const [short, tall] = range('height')

  return (
    right - left < 1080 * 0.15 &&
    bottom - top < 1920 * 0.15 &&
    steady(wide, narrow) &&
    steady(tall, short)
  )
}

// A repeatable split can be disguised by mirroring the move or changing
// the distance between the baselines. Leave room for real page turns,
// vertical handoffs and exchanges of reading order during the shot.
function split(headline: Ink[], caption: Ink[]) {
  function side(line: Ink[]) {
    if (line.length < 3 || Math.abs(line[0].x - 540) >= 80) {
      return 0
    }

    const first = line[0]
    const last = line[line.length - 1]

    if (
      line.some((p) => Math.abs(p.y - first.y) > 400 || p.height > p.width) ||
      (last.x - 540) * (last.x - first.x) <= 0
    ) {
      return 0
    }

    return last.x - first.x
  }

  const a = side(headline)
  const b = side(caption)
  const area = ({ width, height }: Ink) => width * height

  return (
    a * b < 0 &&
    Math.abs(a - b) > 150 &&
    Math.abs(headline[headline.length - 1].x - caption[caption.length - 1].x) > 150 &&
    area(headline[headline.length - 1]) < area(headline[0]) * 0.85
  )
}

// A 200px slide can change the entire layout of a narrow spine but barely
// move a broad headline. Check the lettering against itself as well as the
// page. Count a handoff anywhere in the shot, including intermediate poses.
function retained(line: Ink[]) {
  if (line.length < 3) {
    return false
  }

  const first = line[0]
  const near = (a: number, b: number, delta: number) =>
    steady(a, b) && Math.abs(delta) < 0.75 * Math.max(a, b)

  return line.every(
    (box) =>
      near(first.width, box.width, first.x - box.x) &&
      near(first.height, box.height, first.y - box.y),
  )
}

// A long line can slide more than a word's width while still occupying the
// same space. Compare rectangles in the actual frame, including changes in
// type size. A reveal in the middle counts even when the last pose is close.
function placement(line: Ink[]): Placement | undefined {
  if (line.length < 2) {
    return
  }

  const first = line[0]
  const side = Math.sign(first.y - 960)
  const onEdge = line.every(({ y, width, height }) => width >= height && side * (y - 960) > 320)

  const stays = line.every(({ x, y, width, height }) => {
    const w = Math.min(width, first.width, (width + first.width) / 2 - Math.abs(x - first.x))
    const h = Math.min(height, first.height, (height + first.height) / 2 - Math.abs(y - first.y))
    const intersection = Math.max(0, w) * Math.max(0, h)

    return intersection > (width * height + first.width * first.height - intersection) / 2
  })

  return { edge: onEdge ? side : 0, stays }
}

// Changing the origin or easing of the same straight move can look varied
// on a wall of stills. Look at the whole path and the size of the ink too.
function slide(line: Ink[]): Slide | undefined {
  if (line.length < 3) {
    return
  }

  const first = line[0]
  const last = line[line.length - 1]
  const dx = last.x - first.x
  const dy = last.y - first.y
  const length = Math.hypot(dx, dy)

  if (length < 40) {
    return
  }

  for (const { x, y, width, height } of line) {
    const perpendicular = Math.abs((x - first.x) * dy - (y - first.y) * dx) / length

    if (
      Math.abs(width - first.width) > 3 + first.width * 0.1 ||
      Math.abs(height - first.height) > 3 + first.height * 0.1 ||
      perpendicular > 6 + length * 0.11
    ) {
      return
    }
  }

  // Treat mirrored gestures alike. A change of reading order, an arc or
  // a proportional change in type size can give a move a different role.
  return { dx: Math.abs(dx), dy: Math.abs(dy), length }
}

// Two lines can keep framing the same central panel while changing typeface,
// scale, left/right alignment and timing. A vertical title, a word spanning
// the middle or a genuine handoff into another part of the frame is different.
function band(line: Ink[]) {
  function side({ width, height, y }: Ink) {
    if (height > width) {
      return 0
    }

    const middle = 1920 / 2
    const clearance = Math.max(height / 2, 0.2 * middle)

    return Math.abs(y - middle) > clearance ? Math.sign(y - middle) : 0
  }

  if (line.length < 2) {
    return 0
  }

  const first = side(line[0])

  return first === side(line[line.length - 1]) &&
    line.filter((p) => side(p) === first).length >= 0.8 * line.length
    ? first
    : 0
}

export function describeComposition(headline: Ink[], caption: Ink[]): Composition {
  return {
    stacked: stacks(headline) && stacks(caption),
    confined: confined(headline) && confined(caption),
    split: split(headline, caption),
    retained: Number(retained(headline)) + Number(retained(caption)),
    staging: staging(headline, caption),
    headline: endpoints(headline),
    caption: endpoints(caption),
    separated: band(headline) * band(caption) === -1,
    slides: { headline: slide(headline), caption: slide(caption) },
    placement: { headline: placement(headline), caption: placement(caption) },
  }
}

// A short set of paired figures can deliberately use a common grid. A
// whole finale made of the same top value, chart and footnote reads as a
// slideshow, even when the product chapters have a wide range of layouts.
export function finaleProblem(rows: readonly Composition[]) {
  const split = rows.filter((row) => row.separated).length

  if (rows.length >= 5 && split * 5 >= rows.length * 4) {
    return (
      `The numbers and their labels stay on opposite sides of the artwork in ${split} of ${rows.length} finale scenes. ` +
      'Build a different silhouette for each fact. Set a value and its unit together and let the chart take an edge. ' +
      'Try a date printed on the moving page, a count inside the graph, or a full-height illustration.'
    )
  }
}

export function endpointProblem(volumes: readonly Composition[][]) {
  const cues = volumes.flatMap((rows, i) =>
    rows.map((row, j) => ({ row, reel: i + 1, cue: j + 1 })),
  )

  // Recurring stings and the finale are excluded by the director. A single
  // chapter may deliberately use one structure for a short comparison.
  const chapters = volumes.filter((rows) => rows.length).length

  if (cues.length < 8 || chapters < 2) {
    return
  }

  for (const role of ['caption', 'headline'] as const) {
    for (const { row } of cues) {
      const positions = row[role]

      if (!positions) {
        continue
      }

      const alike = cues.filter(({ row }) => {
        const other = row[role]

        return other && positions.every((n, i) => Math.abs(n - other[i]) < (i % 2 ? 96 : 81))
      })

      if (alike.length >= cues.length * 0.6 && new Set(alike.map((c) => c.reel)).size > 1) {
        const examples = alike
          .slice(0, 4)
          .map((c) => c.reel + '/' + c.cue)
          .join(', ')

        return (
          `The ${role} uses the same opening and landing areas in ${alike.length} of ${cues.length} story scenes. ` +
          `Compare reel/cue ${examples} on the walls. Compose the words around what each subject does. ` +
          'Remove the shared title or subtitle strip. Small offsets and extra motion are not a redesign.'
        )
      }
    }
  }

  const separated = cues.filter(({ row }) => row.separated)

  if (separated.length * 3 >= cues.length * 2 && new Set(separated.map((c) => c.reel)).size > 1) {
    return (
      `The headline and caption stay in opposite top and bottom bands in ${separated.length} of ${cues.length} story scenes. ` +
      'Compose some shots from the point of action. Let a detail fill the page, set a phrase beside it or join the words to the image. ' +
      'Moving both lines farther apart or swapping the top and bottom preserves the same layout.'
    )
  }

  // A repeated edge alone is fine when the other line reclaims space.
  // Check for a largely fixed pair even when different headings, sizes
  // and offsets avoid the identical-start and identical-end check.
  for (const role of ['caption', 'headline'] as const) {
    const other = role === 'caption' ? 'headline' : 'caption'

    for (const side of [-1, 1]) {
      const edge = cues.filter(({ row }) => row.placement?.[role]?.edge === side)
      const fixed = edge.filter(({ row }) => row.placement?.[other]?.stays)

      if (
        edge.length * 6 >= cues.length * 5 &&
        fixed.length * 2 >= cues.length &&
        new Set(fixed.map((c) => c.reel)).size > 1
      ) {
        const examples = fixed.slice(0, 4).map(({ reel, cue }) => reel + '/' + cue)
        const area = side === 1 ? 'lower' : 'upper'

        return (
          `The ${role} stays in the ${area} third in ${edge.length} of ${cues.length} story scenes. ` +
          `In ${fixed.length} of those the ${other} also keeps most of its original space. ` +
          `Compare reel/cue ${examples.join(', ')} with the instant print in the README. ` +
          'Start at the result. What occupied its space before the action? ' +
          'Recompose around that exchange. Avoid longer slides and arbitrary detours.'
        )
      }
    }
  }

  for (const role of ['caption', 'headline'] as const) {
    const moves = cues.flatMap(({ row, reel, cue }) => {
      const move = row.slides?.[role]

      return move ? [{ ...move, reel, cue }] : []
    })

    if (moves.length < cues.length * 0.8) {
      continue
    }

    let largest: typeof moves = []

    for (const a of moves) {
      const alike = moves.filter(
        (b) => Math.hypot(a.dx - b.dx, a.dy - b.dy) <= Math.min(a.length, b.length) / 3,
      )

      if (alike.length > largest.length && new Set(alike.map((b) => b.reel)).size > 1) {
        largest = alike
      }
    }

    if (largest.length * 3 >= cues.length * 2) {
      const examples = largest.slice(0, 4).map(({ reel, cue }) => reel + '/' + cue)

      return (
        `The ${role} makes the same straight slide at constant size in ${largest.length} of ${cues.length} story scenes. ` +
        `Compare reel/cue ${examples.join(', ')}. What fills the space the words leave behind? ` +
        'Build the movement from a real edge, gesture or reveal. Avoid adding arbitrary offsets or a detour.'
      )
    }
  }

  const stacked = cues.filter(({ row }) => row.stacked)

  if (stacked.length * 4 >= cues.length * 3 && new Set(stacked.map((c) => c.reel)).size > 1) {
    const examples = stacked.slice(0, 4).map(({ reel, cue }) => reel + '/' + cue)

    return (
      `Both lines settle on the same centerline with little change of scale in ${stacked.length} of ${cues.length} story scenes. ` +
      `Compare reel/cue ${examples.join(', ')} on the landing wall. ` +
      'Compose around a specific object. Try a word printed on a moving surface, or let a score take over a billboard. ' +
      'Varying the start, nudging the end or alternating top and bottom preserves the stack.'
    )
  }

  const splits = cues.filter(({ row }) => row.split)

  if (splits.length * 4 >= cues.length * 3 && new Set(splits.map((c) => c.reel)).size > 1) {
    const examples = splits.slice(0, 4).map(({ reel, cue }) => reel + '/' + cue)

    return (
      `Two centered lines slide apart as the title shrinks in ${splits.length} of ${cues.length} story scenes. ` +
      `Compare reel/cue ${examples.join(', ')} in the review sheets. ` +
      'Design a new relationship between the words and the action. Which subject could carry its name? ' +
      'Mirroring the slide or changing its starting point keeps the same gesture.'
    )
  }

  const small = cues.filter(({ row }) => row.confined)

  if (small.length * 4 >= cues.length * 3 && new Set(small.map((c) => c.reel)).size > 1) {
    const examples = small.slice(0, 4).map(({ reel, cue }) => reel + '/' + cue)

    return (
      `Both lines barely change position or scale in ${small.length} of ${cues.length} story scenes. ` +
      `Compare reel/cue ${examples.join(', ')} at phone size. ` +
      'Design two different compositions for the same action. Let a detail expand into the space a word occupied. ' +
      'Longer nudges, wobbles or a different centerline will still look like the same shot.'
    )
  }

  const partial = cues.filter(({ row }) => row.retained)
  const both = partial.filter(({ row }) => row.retained === 2)

  if (
    partial.length * 5 >= cues.length * 4 &&
    both.length * 2 >= cues.length &&
    new Set(both.map((c) => c.reel)).size > 1
  ) {
    const examples = both.slice(0, 4).map(({ reel, cue }) => reel + '/' + cue)

    return (
      `At least one line stays close to its original position and scale in ${partial.length} of ${cues.length} story scenes. ` +
      `Both do in ${both.length}. Compare reel/cue ${examples.join(', ')} in the first and last columns. ` +
      'Redraw the destination before animating. Give the subject the space a word used, or give the word a new job on the object. ' +
      'A longer slide across empty space will look just as arbitrary.'
    )
  }

  // A rotation of layouts can evade every single-line test. Compare each
  // shot to other chapters. Count it once, even if several neighbors match.
  if (cues.length >= 24 && chapters >= 4) {
    const repeated = cues.flatMap(({ row }) => {
      const path = row.staging

      if (!path) {
        return []
      }

      const matches = new Map<number, number>()

      for (const { row, reel, cue } of cues) {
        const other = row.staging

        if (other && path.every((value, i) => Math.abs(value - other[i]) <= 54)) {
          matches.set(reel, cue)
        }
      }

      return matches.size >= Math.max(4, chapters / 2) ? [matches] : []
    })

    if (repeated.length * 4 >= cues.length * 3) {
      const examples = [...repeated[0]].slice(0, 4).map(([reel, cue]) => reel + '/' + cue)

      return (
        `Both lines repeat a familiar path in ${repeated.length} of ${cues.length} story scenes. ` +
        `Compare reel/cue ${examples.join(', ')} from start through the middle to the landing. ` +
        'Break the rotation of layouts. Stage the words with the subject in each chapter. ' +
        'Changing labels or nudging the same paths preserves the repetition.'
      )
    }
  }
}
