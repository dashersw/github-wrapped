import assert from 'node:assert/strict'
import test from 'node:test'
import { describeComposition, endpointProblem, finaleProblem } from '../src/composition.ts'

function shot(i: number, change = 'none', swap = false) {
  const x = 225 + 43 * i
  const y = 410 + 115 * i
  const travel = 147 + (i % 5) * 5
  const poses = [0, 0.21, 0.46, 0.81, 1]
  const line = poses.map((t) => {
    const p = t ** (1 + (i % 3))

    return {
      x: x + (i % 2 ? -1 : 1) * p * travel,
      y:
        y +
        (i % 3 ? 1 : -1) * p * (change === 'axis' ? 0 : travel) +
        (change === 'bow' ? 130 * Math.sin(Math.PI * t) : 0),
      width: 246 + (change === 'scale' ? 134 : 2) * t,
      height: 55 + (change === 'scale' ? 30 : 1) * t,
    }
  })
  const title = poses.map((p) => ({
    x: 1080 - x,
    y: y - 120 * p,
    width: 321 + 84 * p,
    height: 110 + 35 * p,
  }))

  return swap ? describeComposition(line, title) : describeComposition(title, line)
}

test('recognizes the same slide across chapters with new origins, timing and reflections', () => {
  for (const swap of [true, false]) {
    const all = Array.from({ length: 10 }, (_, i) => shot(i, 'none', swap))
    const result = endpointProblem([all.slice(0, 5), [], all.slice(5)])

    assert.match(
      result ?? '',
      swap ? /headline makes the same straight/ : /caption makes the same straight/,
    )
    assert.match(result ?? '', /10 of 10 story scenes/)
    assert.equal(endpointProblem([all]), undefined)
    assert.equal(endpointProblem([all.slice(0, 4), all.slice(4, 7)]), undefined)
  }
})

test('permits real changes of scale, path and axis, including across very different volumes', () => {
  const first = Array.from({ length: 6 }, (_, i) => shot(i))

  for (const variation of ['bow', 'axis', 'scale']) {
    const other = Array.from({ length: 6 }, (_, i) => shot(i + 6, variation))

    assert.equal(endpointProblem([first, other]), undefined)
    assert.equal(endpointProblem([first, other.slice(0, 4)]), undefined)
  }

  assert.equal(endpointProblem([first.slice(0, 4), first.slice(4), [], []]), undefined)
})

test('requires a series dominated by slides and a repeated gesture spanning multiple volumes', () => {
  const rows = Array.from({ length: 12 }, (_, i) => shot(i, i < 8 ? 'none' : 'axis'))

  assert.equal(endpointProblem([rows.slice(0, 8), rows.slice(8)]), undefined)
  assert.match(endpointProblem([rows.slice(0, 6), rows.slice(6)]) ?? '', /8 of 12/)
  rows[9] = shot(9, 'scale')
  rows[10] = shot(10, 'bow')
  rows[11] = shot(11, 'scale')
  assert.equal(endpointProblem([rows.slice(0, 6), rows.slice(6)]), undefined)
})

function strip(i: number, anchored: boolean, pinned: boolean, reverse = false) {
  const times = [0, 0.22, 0.46, 0.62, 1]
  const line = times.map((t) => ({
    x: 395 + 54 * (i % 5) + (i % 2 ? 85 : -125) * t,
    y: (reverse ? 239 : 1380) + (i % 4) * 67 + (anchored ? 0 : (reverse ? 520 : -760) * t),
    height: 56,
    width: 410 + 195 * t,
  }))
  const label = times.map((t) => ({
    x: 407 + 47 * (i % 6) + Math.cos(i * 6) * 90 * t,
    y: 721 + 58 * (i % 8) - (pinned ? 0 : 417 * t),
    height: 123,
    width: 602,
  }))

  return reverse ? describeComposition(line, label) : describeComposition(label, line)
}

test('a shared edge with small lettering adjustments inside the same space reads as a fixed frame', () => {
  for (const reverse of [true, false]) {
    const shots = Array.from({ length: 12 }, (_, i) =>
      strip(i, i < 10, i % 2 === 0 || i === 3, reverse),
    )
    const split = () => endpointProblem([shots.slice(0, 6), [], shots.slice(6)])

    assert.match(
      split() ?? '',
      reverse ? /headline stays in the upper third/ : /caption stays in the lower third/,
    )
    assert.match(split() ?? '', /10 of 12 story scenes.*6 of those/)
    shots[3] = strip(3, true, false, reverse)
    assert.equal(split(), undefined)
    shots[3] = strip(3, true, true, reverse)
    shots[9] = strip(9, false, false, reverse)
    assert.equal(split(), undefined)
  }
})

test('an isolated edge, a middle reveal and a change of hierarchy leave room for the subject', () => {
  const shots = Array.from({ length: 12 }, (_, i) => strip(i, true, i < 6))

  assert.equal(endpointProblem([shots.slice(0, 6), shots.slice(6)]), undefined)

  const initial = { x: 540, y: 391, width: 640, height: 132 }
  const sideways = { ...initial, x: 675 }
  const pose = (middle: typeof initial) =>
    describeComposition([initial, middle, sideways], []).placement

  assert.equal(pose(sideways)?.headline?.stays, true)
  assert.equal(pose({ ...initial, y: 880 })?.headline?.stays, false)
  assert.equal(pose({ ...initial, width: 320, height: 66 })?.headline?.stays, false)
  assert.equal(pose({ ...initial, width: 120, height: 560 })?.headline?.edge, 0)
  assert.equal(pose(initial)?.caption, undefined)
  assert.equal(describeComposition([], [initial]).placement?.caption, undefined)
})

function rotation(reel: number, bend = 0, count = 5) {
  return Array.from({ length: 6 }, (_, index) => {
    const i = (reel + index) % 6
    const steps = Array.from({ length: count }, (_, frame) => frame / (count - 1))
    const x = 340 + i * 64
    const y = 425 + i * 134
    const label = steps.map((t) => ({
      x: x + 135 * t,
      y: y - 120 * t,
      width: 290 + i * 12 + t * 170,
      height: 110 + t * 44,
    }))
    const line = steps.map((t) => ({
      x: 1080 - x + 3 * reel - 140 * t,
      y: y + 320 + 110 * t + bend * Math.sin(Math.PI * t),
      width: 410 + 105 * t,
      height: 55 + 14 * t,
    }))

    return describeComposition(label, line)
  })
}

test('catches a rotating set of paired paths in boards and full proofs despite changing order', () => {
  const rows = Array.from({ length: 7 }, (_, i) => rotation(i, 0, i % 2 ? 103 : 5))
  const report = endpointProblem([...rows, []])

  assert.match(report ?? '', /Both lines repeat.*42 of 42/)
  assert.match(report ?? '', /1\/1, 2\/6, 3\/5, 4\/4/)
})

test('a visual rhyme in a few chapters, a new middle or a genuinely different second line is fine', () => {
  const rows = Array.from({ length: 3 }, (_, i) => rotation(i))
  const more = Array.from({ length: 4 }, (_, i) => rotation(i, 95 * (i + 1)))

  assert.equal(endpointProblem([...rows, ...more]), undefined)
  assert.equal(endpointProblem([...rows, ...rows, ...more, ...more, ...more]), undefined)
  assert.equal(endpointProblem([...rows, [], []]), undefined)
  assert.equal(endpointProblem(Array.from({ length: 6 }, (_, i) => rotation(i, 0, 4))), undefined)
})

test('counts scenes once and requires repetition over three quarters of the edit or more', () => {
  const rows = Array.from({ length: 6 }, (_, i) => rotation(i))
  const last = rotation(7, 180)

  assert.match(endpointProblem([...rows, rotation(6, 100), last]) ?? '', /36 of 48/)
  rows[0][0] = rotation(0, -100)[0]
  assert.equal(endpointProblem([...rows, rotation(6, 100), last]), undefined)
})

function stack(index: number, change = 'none') {
  const frames = index % 2 ? 5 : 76
  const dir = index % 2 ? 1 : -1
  const poses = Array.from({ length: frames }, (_, i) => i / (frames - 1))
  const headline = poses.map((t) => ({
    x: 540 + dir * (1 - t) * (15 + index * 14),
    y: (dir === 1 ? 321 : 1335) + t * (76 + index * 23) * dir,
    width: 715 + (change === 'size' ? 260 : 40) * t,
    height: 110 + 7 * t,
  }))
  const caption = poses.map((t) => ({
    x: (change === 'offset' ? 316 : 536) + dir * (1 - t) * (index % 2 ? 214 : 28),
    y:
      (dir === 1 ? 590 : 1547) -
      t * dir * 136 +
      (change === 'travel' ? 490 * Math.sin(Math.PI * t) : 0),
    width: change === 'side' ? 90 : 665,
    height: change === 'side' ? 566 : 113,
  }))

  return describeComposition(headline, caption)
}

test('flags repeated centered finishes with alternating heights and unequal opening moves', () => {
  const rows = Array.from({ length: 8 }, (_, i) => stack(i))
  const read = () => endpointProblem([rows.slice(0, 4), [], rows.slice(4)])

  assert.match(read() ?? '', /same centerline.*8 of 8/)
  assert.equal(endpointProblem([rows]), undefined)
  assert.equal(endpointProblem([rows.slice(0, 4), rows.slice(4, 7)]), undefined)
  rows[1] = stack(1, 'travel')
  rows[6] = stack(6, 'size')
  assert.match(read() ?? '', /same centerline.*6 of 8/)
  rows[4] = stack(4, 'side')
  assert.equal(read(), undefined)
})

test('permits centered type with a change of hierarchy or a handoff', () => {
  for (const change of ['side', 'size', 'offset', 'travel']) {
    assert.equal(stack(1, change).stacked, false)
  }

  assert.equal(describeComposition([], []).stacked, false)
  const one = { x: 540, y: 637, width: 697, height: 106 }

  assert.equal(describeComposition([one, one, one], [one, one]).stacked, false)
})

function pair(index: number, reveal = '') {
  const horizontal = index % 2 === 0
  const count = index % 3 ? 5 : 125
  const phases = Array.from({ length: count }, (_, i) => i / (count - 1))
  const a = phases.map((t) => ({
    x: 140 + index * 64 + (90 + index * 6) * t,
    y: 170 + index * 138,
    width: horizontal ? 630 - 94 * t : 138 + 20 * t,
    height: horizontal ? 148 : 733,
  }))
  const b = phases.map((t) => ({
    x: 645 - index * 37 + (reveal === 'side' ? 254 : 19 + index * 16) * t,
    y:
      490 +
      index * 120 +
      (140 - index * 17) * t +
      (reveal === 'middle' ? 338 * Math.sin(Math.PI * t) : 0),
    width: 463 + (reveal === 'shrink' ? 210 : 23) * (1 - t),
    height: 110 + 8 * t,
  }))

  return describeComposition(a, b)
}

test('small adjustments on both lines are still small across mixed axes and layouts', () => {
  const shots = Array.from({ length: 8 }, (_, i) => pair(i))
  const report = () => endpointProblem([shots.slice(0, 4), [], shots.slice(4)])

  assert.match(report() ?? '', /barely change.*8 of 8/)
  assert.equal(endpointProblem([shots]), undefined)
  assert.equal(endpointProblem([shots.slice(0, 4), shots.slice(4, 7)]), undefined)
  shots[1] = pair(1, 'middle')
  shots[4] = pair(4, 'shrink')
  assert.match(report() ?? '', /barely change.*6 of 8/)
  shots[5] = pair(5, 'side')
  assert.equal(report(), undefined)
})

test('a substantial change of size or position anywhere in either path counts', () => {
  for (const kind of ['middle', 'shrink', 'side']) {
    assert.equal(pair(0, kind).confined, false)
    assert.equal(pair(1, kind).confined, false)
  }

  assert.equal(pair(0).confined, true)
  assert.equal(describeComposition([], []).confined, false)
})

function fan(i: number, change = '') {
  const count = i % 3 ? 5 : 110
  const frames = Array.from({ length: count }, (_, f) => f / (count - 1))
  const direction = i % 2 ? 1 : -1
  const headline = frames.map((t) => ({
    x: (change === 'spine' ? 294 : 540) + direction * (135 + i * 7) * t,
    y: 233 + i * 112 + t * 43,
    width: 781 - (change === 'stay' ? 0 : 296 * t),
    height: change === 'side' ? 824 : 130,
  }))
  const caption = frames.map((t) => ({
    x: 537 - (change === 'together' ? -1 : 1) * direction * (130 - i * 4) * t * t,
    y: 1630 - i * 112 - (change === 'turn' ? 493 * Math.sin(Math.PI * t) : t * 28),
    width: 676 - (i % 3) * 92 * t,
    height: 153,
  }))

  return describeComposition(headline, caption)
}

test('catches a repeated center split with mirrored moves, staggered lines and changing sizes', () => {
  const shots = Array.from({ length: 8 }, (_, i) => fan(i))
  const report = () => endpointProblem([shots.slice(0, 4), [], shots.slice(4)])

  assert.match(report() ?? '', /slide apart.*8 of 8/)
  assert.equal(endpointProblem([shots]), undefined)
  assert.equal(endpointProblem([shots.slice(0, 4), shots.slice(4, 7)]), undefined)
  shots[3] = fan(3, 'stay')
  shots[7] = fan(7, 'turn')
  assert.match(report() ?? '', /slide apart.*6 of 8/)
  shots[2] = fan(2, 'spine')
  assert.equal(report(), undefined)
})

test('a different opening, handoff or direction breaks the split', () => {
  for (const change of ['side', 'turn', 'stay', 'together', 'spine']) {
    assert.equal(fan(0, change).split, false)
    assert.equal(fan(1, change).split, false)
  }

  assert.equal(describeComposition([], []).split, false)
})

test('a broad title moving a few characters keeps its space while a spine moving the same distance frees it', () => {
  const across = (width: number, height: number, shift: number, scale = 1) =>
    [0, 0.3, 0.5, 0.65, 1].map((t) => ({
      width: width * (1 + t * (scale - 1)),
      height,
      x: 400 + shift * t,
      y: 875,
    }))
  const wide = across(747, 130, 180)
  const spine = across(96, 512, 180)
  const opens = across(460, 110, 63, 1.4)
  const mid = across(580, 110, 75)

  mid[2].y += 148
  assert.equal(describeComposition(wide, wide).retained, 2)
  assert.equal(describeComposition(wide, spine).retained, 1)
  assert.equal(describeComposition(opens, mid).retained, 0)
  assert.equal(describeComposition([], []).retained, 0)
})

test('keeps quiet lettering in individual scenes and checks only a pervasive pattern across chapters', () => {
  const rows = [2, 2, 1, 1, 0, 2, 2, 2, 1, 0].map((retained) => ({ retained }))
  const read = () => endpointProblem([rows.slice(0, 5), [], rows.slice(5)])

  assert.match(read() ?? '', /8 of 10 story scenes.*Both do in 5/)
  assert.equal(endpointProblem([rows]), undefined)
  assert.equal(endpointProblem([rows.slice(0, 5), rows.slice(5, 7)]), undefined)
  rows[2].retained = 0
  assert.equal(read(), undefined)
  rows[2].retained = 1
  rows[5].retained = 1
  assert.equal(read(), undefined)
})

test('short comparisons and distinct layouts can coexist with a recurring chart', () => {
  const band = { separated: true }
  const label = { separated: false }
  const group = [band, band, band, band]

  assert.equal(finaleProblem(group), undefined)
  assert.match(finaleProblem([...group, label]) ?? '', /opposite sides.*4 of 5 finale scenes/)
  assert.equal(finaleProblem([...group, label, label]), undefined)
  assert.equal(endpointProblem([[...group, band]]), undefined)
})
