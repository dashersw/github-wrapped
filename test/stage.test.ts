import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { face } from '../src/faces.ts'
import { place, stage, title } from '../src/stage.ts'
import { observeText, ShotMotion } from '../src/text-motion.ts'

const setup = stage({
  gate: [
    [0, 220, 220, 400, 200, -10],
    [0.2, 310, 215, 500, 165],
    [0.9, 325, 250, 450, 100, 10],
  ],
  name: [
    [0.3, 210, 220, 290, 90],
    [1, 300, 450, 550, 100, 1],
  ],
})

test('placement tracks share a timeline while each has its own start, key times and final hold', () => {
  const first = setup(0)
  const middle = setup(0.2)

  assert.deepEqual(middle.gate, { x: 310, y: 215, width: 500, height: 165, degrees: 0 })
  assert.deepEqual(middle.name, first.name)
  assert.deepEqual(setup(0.9).gate, setup(1).gate)
  assert.deepEqual(setup(1).name, { x: 300, y: 450, width: 550, height: 100, degrees: 1 })
  middle.gate.width = 10
  assert.equal(setup(0.2).gate.width, 500)
  assert.throws(() => setup(Infinity), /finite/)
  assert.throws(() => stage({ part: [[0, 10, 10, 10, 10]] }), /two or more/)
  assert.throws(
    () =>
      stage({
        part: [
          [0, 10, 10, 10, 10],
          [1, 10, 10, 0, 10],
        ],
      }),
    /positive/,
  )
})

test('the origin follows a rotated corner at natural scale, including nested placement', () => {
  const ctx = createCanvas(600, 600).getContext('2d')
  const before = ctx.getTransform()
  const pose = { x: 250, y: 200, width: 160, height: 80, degrees: 90 }

  place(ctx, pose, (area) => {
    assert.deepEqual(area, { x: 0, y: 0, width: 160, height: 80 })
    const { a, b, c, d, e, f } = ctx.getTransform()

    assert.ok(Math.abs(a) + Math.abs(d) < 0.0001)
    assert.deepEqual([b, c, e, f], [1, -1, 290, 120])
    place(ctx, { x: 80, y: 40, width: 10, height: 20, degrees: -90 }, () => {
      const { a, b, c, d, e, f } = ctx.getTransform()

      assert.ok(Math.abs(b) + Math.abs(c) < 0.0001)
      assert.deepEqual([a, d, e, f], [1, 1, 245, 190])
      ctx.fillRect(0, 0, 10, 20)
    })
  })
  assert.equal(ctx.getImageData(250, 200, 1, 1).data[3], 255)
  assert.throws(
    () =>
      place(ctx, pose, () => {
        throw new Error('test')
      }),
    /test/,
  )
  assert.throws(() => place(ctx, pose, async () => {}), /synchronously/)
  assert.throws(() => place(ctx, { ...pose, width: NaN }, () => {}), /finite/)
  assert.deepEqual(ctx.getTransform(), before)
})

test('an angled, moving two-line title is one tracked block throughout the shot', () => {
  const canvas = createCanvas(600, 600)
  const ctx = canvas.getContext('2d')
  const capture = observeText(canvas)
  const motion = new ShotMotion()

  for (let i = 0; i <= 60; i++) {
    ctx.reset()
    ctx.fillStyle = '#ffeddd'
    ctx.fillRect(0, 0, 600, 600)
    const pose = setup(i / 60).name

    capture.trackText('headline', () =>
      title(ctx, pose, ['Morning', 'Edition'], {
        color: '#320e33',
        face: face('dmSerifItalic'),
        gap: 0.04,
        align: 'right',
      }),
    )
    motion.add(i, capture.finish())
  }

  const preview = motion.preview()

  assert.equal(preview.readings.length, 61)
  assert.ok(preview.readings.every((r) => r.length === 1 && r[0].height > 78))
  assert.doesNotThrow(() => motion.check('Moving title'))
})

test('different installed cuts produce different measured, visible lettering, with no axis scaling', () => {
  const canvas = createCanvas(600, 600)
  const ctx = canvas.getContext('2d')
  const capture = observeText(canvas)
  const widths = new Set<number>()

  for (const cut of [
    'anton',
    'barlow',
    'barlowBold',
    'dmSerif',
    'dmSerifItalic',
    'racing',
    'shrikhand',
    'spaceGrotesk',
    'spaceMono',
    'unbounded',
  ] as const) {
    const alias = face(cut)

    assert.equal(face(cut), alias)
    ctx.reset()
    ctx.font = '74px "' + alias + '"'
    widths.add(ctx.measureText('Foxtrot').width)
    ctx.fillStyle = '#ffeddd'
    ctx.fillRect(0, 0, 600, 600)
    const pose = setup(0).name

    title(ctx, pose, 'Foxtrot', { color: '#320e33', face: alias })
    const ink = capture.finish().get('Foxtrot')

    assert.ok(ink && ink.width <= pose.width + 2 && ink.height <= pose.height + 2)
    assert.ok(Math.abs(ink.x - pose.x) < 4 && Math.abs(ink.y - pose.y) < 4)
  }

  assert.equal(widths.size, 10)
  assert.throws(() => face('mistyped' as 'anton'), /installed/)
})
