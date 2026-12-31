import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { similarShots } from '../src/similarity.ts'
import { cellHeight as h, cellWidth as w, samples, studyPairs } from '../src/storyboard.ts'

test('a small change stands out in neighboring shots, without matching distant stories', () => {
  const shape = (x: number) => Float32Array.of(x, Math.sqrt(1 - x * x))
  const first = { reel: 1, cue: 1, shapes: [shape(1), shape(1), shape(1)] }
  const neighbor = { reel: 1, cue: 3, shapes: [shape(0.8), shape(0.8), shape(0.8)] }

  assert.equal(similarShots([first, neighbor]).length, 1)
  assert.deepEqual(similarShots([first, { ...neighbor, reel: 2 }]), [])
  assert.deepEqual(similarShots([first, { ...neighbor, cue: 4 }]), [])
  assert.deepEqual(
    similarShots([first, { ...neighbor, shapes: [shape(0.7), shape(1), shape(1)] }]),
    [],
  )
})

function reel(count: number, motif: 'cross' | 'disc' | 'none' | 'landing', inverse = false) {
  const page = createCanvas(w * samples.length, h * (count + 1))
  const ctx = page.getContext('2d')
  const box = { x: 540, y: 380, width: 900, height: 190 }
  const poses = Array.from({ length: count }, (_, i) => {
    const readings = samples.map((_, col) => {
      ctx.save()
      ctx.translate(col * w, (i + 1) * h)
      ctx.fillStyle = inverse ? '#171511' : '#f7eedb'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = inverse ? '#ffeb89' : '#181714'
      ctx.fillRect(20, 40, inverse ? 88 : 105, 20)
      ctx.fillRect(20, 199, 100, 23)
      ctx.translate(65 + col * 4 + (inverse ? 6 : 0), 127)

      if (motif === 'cross' || (motif === 'landing' && col >= 3)) {
        ctx.fillRect(-10, -34, 20, 68)
        ctx.fillRect(-38, -10, 76, 20)
      } else if (motif === 'disc' || motif === 'landing') {
        ctx.beginPath()
        ctx.arc(0, 0, 34, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()

      return [box, { ...box, y: 1580 }]
    })

    return { readings }
  })

  return { page, poses }
}

test('recolored and repositioned drawings match across volumes, excluding the opening and stats', () => {
  const a = reel(1, 'cross')
  const b = reel(1, 'cross', true)
  const [study] = [...studyPairs([a.page, a.page, b.page], [a.poses, [], b.poses])]

  assert.equal(study.name, 'pairs-01.jpg')
  assert.equal(study.panel.length, 1)
  const { left, right, score } = study.panel[0]

  assert.deepEqual([left.reel, left.cue, right.reel, right.cue], [1, 1, 3, 1])
  assert.ok(score > 0.99)
  assert.deepEqual(
    [...study.wall.getContext('2d').getImageData(102, 105, 1, 1).data],
    [247, 238, 219, 255],
  )
})

test('a shared end pose or recurring type is insufficient evidence', () => {
  const a = reel(1, 'cross')

  for (const other of ['disc', 'none', 'landing'] as const) {
    const b = reel(1, other)

    assert.deepEqual([...studyPairs([a.page, b.page], [a.poses, b.poses])], [])
  }

  const empty = reel(2, 'none')

  assert.deepEqual([...studyPairs([empty.page], [empty.poses])], [])
  assert.deepEqual([...studyPairs([a.page], [[{}, { readings: [[]] }]])], [])
})

test('a repeated motif is paginated with each cue shown at most once', () => {
  const a = reel(18, 'cross')
  const pages = [...studyPairs([a.page], [a.poses])]
  const ids = pages.flatMap(({ panel }) => panel.flatMap((p) => [p.left.cue, p.right.cue]))

  assert.equal(pages.length, 2)
  assert.equal(pages[1].name, 'pairs-02.jpg')
  assert.equal(ids.length, 18)
  assert.equal(new Set(ids).size, 18)
})
