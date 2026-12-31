import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { folio, liveArea } from '../src/folio.ts'
import { observeText, printProblems } from '../src/text-motion.ts'
import { airmail } from '../examples/airmail.ts'

const issue = {
  handle: '@studio',
  year: 2024,
  title: 'One two',
  volume: 4,
  count: 5,
  ink: '#111111',
  paper: '#ffffff',
  texture: 0,
}

function page(print = false, frame = 0) {
  const height = print ? 1350 : 1920
  const ctx = createCanvas(1080, height).getContext('2d')

  ctx.fillStyle = '#ff3399'
  ctx.fillRect(0, 0, 1080, height)

  return { ctx, height, print, frame, progress: frame / 899 }
}

test('the folio leaves the artwork clear in both formats and the reveal ends at the margin', () => {
  for (const print of [false, true]) {
    const p = page(print, 899)
    const { ctx } = p
    const { top, bottom } = liveArea(p)
    const at = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
    const before = ctx.getImageData(0, top, 1080, bottom - top)

    ctx.translate(50, 87)
    folio(p, 4, issue)

    assert.deepEqual(ctx.getImageData(0, top, 1080, bottom - top).data, before.data)
    assert.equal(ctx.getTransform().e, 50)
    assert.deepEqual(at(94, top - 2), [17, 17, 17, 255])
    assert.deepEqual(at(1042, 5), [255, 255, 255, 255])
    assert.deepEqual(at(980, bottom), [17, 17, 17, 255])
    if (!print) {
      assert.deepEqual(at(1025, bottom + 101), [17, 17, 17, 255])
      assert.deepEqual(at(1026, bottom + 101), [255, 255, 255, 255])
    }
  }
})

test('the rightmost bar hits with the recording and travels left a frame at a time', () => {
  const reads: number[] = []
  const score = (n: number) => {
    reads.push(n)

    return { attack: n === 11 ? 1 : 0, bass: 0, treble: 0, middle: 0 }
  }

  function shot(f: number, print = false) {
    const p = page(print, f)

    folio(p, -1, { ...issue, score })

    return p.ctx
  }

  const a = shot(11)

  assert.deepEqual(
    reads,
    Array.from({ length: 12 }, (_, i) => i),
  )
  assert.equal(a.getImageData(1021, 51, 1, 1).data[0], 17)
  const b = shot(12)

  assert.equal(b.getImageData(1021, 51, 1, 1).data[0], 255)
  assert.equal(b.getImageData(1006, 51, 1, 1).data[0], 17)
  reads.length = 0
  shot(480, true)
  assert.equal(reads.length, 0)
  shot(880)
  assert.deepEqual(
    reads,
    Array.from({ length: 64 }, (_, i) => 817 + i),
  )
  assert.ok(shot(11).canvas.toBuffer('image/png').equals(a.canvas.toBuffer('image/png')))
})

test('rejects invalid counts, page geometry and frames before applying ink', () => {
  const frame = page()
  const before = frame.ctx.canvas.toBuffer('image/png')

  for (const index of [-2, 1.5, 5]) {
    assert.throws(() => folio(frame, index, issue), /shot index/)
  }

  assert.throws(() => folio(frame, 1, { ...issue, volume: 0 }), /positive/)
  assert.throws(() => folio(frame, 1, { ...issue, texture: 1.04 }), /grain/)
  assert.throws(() => folio({ ...frame, frame: -1 }, 1, issue), /frame/)
  assert.throws(() => folio({ ...frame, print: true }, 1, issue), /surface/)
  assert.ok(frame.ctx.canvas.toBuffer('image/png').equals(before))
})

test('a supplied photograph follows the time of the stamp and prints with readable lettering', async () => {
  const times: number[] = []
  const image = createCanvas(120, 90)
  const draw = await airmail(async (t) => {
    times.push(t)

    return image
  })

  for (const print of [false, true]) {
    const p = page(print, 466)
    const capture = observeText(p.ctx.canvas, undefined, print)

    await draw({
      ...p,
      width: 1080,
      frames: 900,
      seconds: 466 / 30,
      fps: 30,
      trackText: capture.trackText,
      localFrame: 60,
      elapsed: 2,
      duration: 4,
      t: 0.5,
    })
    const marks = capture.finish()

    assert.equal([...marks].filter(([key, box]) => typeof key === 'symbol' && box).length, 2)
    if (print) {
      assert.deepEqual(printProblems(marks, 'Airmail'), [])
    }
  }

  assert.deepEqual(times, [0.5, 0.96])
})
