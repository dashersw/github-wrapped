import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { afterglow } from '../examples/afterglow.ts'
import { grain, mount, showScreen } from '../src/press.ts'
import { observeText, ShotMotion } from '../src/text-motion.ts'

test('the mat, clipping and offset share the turn but leave the page alone', () => {
  const ctx = createCanvas(200, 200).getContext('2d')
  const pose = { x: 100, y: 100, width: 84, height: 50, degrees: 90 }
  const style = {
    paper: '#fff',
    ink: '#000',
    margin: 8,
    line: 2,
    offset: [12, 12, '#ff0'] as const,
  }
  const rgba = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
  const before = ctx.getTransform()

  mount(ctx, pose, style, (area) => {
    assert.deepEqual(area, { x: 0, y: 0, width: 84, height: 50 })
    ctx.fillStyle = '#f00'
    ctx.fillRect(-50, -50, 200, 200)
  })

  assert.deepEqual(ctx.getTransform(), before)
  assert.deepEqual(rgba(100, 141), [255, 0, 0, 255])
  assert.deepEqual(rgba(100, 145), [255, 255, 255, 255])
  assert.deepEqual(rgba(100, 149), [0, 0, 0, 255])
  assert.deepEqual(rgba(100, 156), [255, 255, 0, 255])
  assert.deepEqual(rgba(100, 166), [0, 0, 0, 0])
  assert.throws(() => mount(ctx, pose, { ...style, margin: -1 }, () => {}), /margin/)
  assert.throws(
    () => mount(ctx, pose, { ...style, offset: [0, Infinity, '#fff'] }, () => {}),
    /offset/,
  )
  assert.throws(() => mount(ctx, pose, { ...style, line: 0 }, async () => {}), /synchronously/)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 5, 5)
  assert.equal(rgba(1, 1)[3], 255)
})

test('a changing tilt keeps both edge labels and the marked control in frame', () => {
  const ctx = createCanvas(240, 280).getContext('2d')
  const bounds = { x: 16, y: 58, width: 208, height: 185 }
  const border = { paper: '#fff', ink: '#000', margin: 5, line: 2 }
  const before = ctx.getTransform()

  for (const [width, height] of [
    [150, 66],
    [84, 146],
  ]) {
    const source = createCanvas(width, height)
    const art = source.getContext('2d')

    art.fillStyle = '#000'
    art.fillRect(0, 0, width, height)
    art.fillStyle = '#ff0'
    art.fillRect(0, 0, 10, height)
    art.fillStyle = '#f00'
    art.fillRect(width - 10, 0, 10, height)

    for (const degrees of [-32, -6, 0, 5, 83, 90, 220]) {
      ctx.reset()
      const pose = { x: 50 + degrees, y: 111 + degrees, width: 255, height: 210, degrees }
      const point = showScreen(ctx, source, pose, { bounds, border })
      const pixel = (u: number) => {
        const { x, y } = point(u, 0.32)

        return [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data]
      }

      assert.deepEqual(ctx.getTransform(), before)
      assert.deepEqual(pixel(5 / width), [255, 255, 0, 255])
      assert.deepEqual(pixel(1 - 5 / width), [255, 0, 0, 255])
      assert.equal(point(0, -0.01).visible, false)

      for (const u of [0, 1]) {
        for (const v of [0, 1]) {
          const { x, y, visible } = point(u, v)

          assert.ok(visible)
          assert.ok(x >= bounds.x - 1e-8 && x <= bounds.x + bounds.width + 1e-8)
          assert.ok(y >= bounds.y - 1e-8 && y <= bounds.y + bounds.height + 1e-8)
        }
      }
    }
  }
})

test('a screen preserves the requested center, proportions and empty space whenever it fits', () => {
  const ctx = createCanvas(240, 280).getContext('2d')
  const source = createCanvas(140, 70)
  const pose = { x: 131, y: 148, width: 100, height: 100, degrees: 0 }

  source.getContext('2d').fillRect(0, 0, 140, 70)
  const point = showScreen(ctx, source, pose)

  assert.deepEqual(point(0, 0), { x: 81, y: 123, visible: true })
  assert.deepEqual(point(1, 1), { x: 181, y: 173, visible: true })
  assert.equal(ctx.getImageData(131, 117, 1, 1).data[3], 0)
  assert.equal(ctx.getImageData(131, 157, 1, 1).data[3], 255)
  assert.throws(() => showScreen(ctx, source, { ...pose, width: -1 }), /positive/)
  assert.throws(() => showScreen(ctx, source, { ...pose, x: Infinity }), /finite/)
  assert.throws(() => showScreen(ctx, source, pose, { bounds: { ...pose, x: 150 } }), /bounds/)
})

test('paper stays still under camera movement and respects the clip and canvas state', () => {
  function sample(x: number, strength?: number) {
    const c = createCanvas(240, 128)
    const ctx = c.getContext('2d')

    ctx.fillStyle = '#777'
    ctx.fillRect(0, 0, 240, 128)
    ctx.beginPath()
    ctx.rect(0, 0, 112, 128)
    ctx.clip()
    ctx.translate(x, 10)
    ctx.rotate(0.1)
    ctx.globalAlpha = 0.83
    const base = ctx.getTransform()
    const alpha = ctx.globalAlpha

    grain(ctx, strength)
    assert.deepEqual(ctx.getTransform(), base)
    assert.equal(ctx.globalAlpha, alpha)
    assert.deepEqual([...ctx.getImageData(160, 50, 1, 1).data], [119, 119, 119, 255])

    return ctx.getImageData(0, 0, 110, 128).data
  }

  assert.deepEqual(sample(0), sample(200))
  assert.ok(new Set(sample(0)).size > 4)
  assert.equal(new Set(sample(42, 0)).size, 2)
  assert.throws(() => sample(0, NaN), /strength/)
})

test('the worked shot retains both lines in motion and is seekable in both formats', async () => {
  const draw = await afterglow()

  for (const print of [false, true]) {
    const height = print ? 1350 : 1920
    const canvas = createCanvas(1080, height)
    const capture = observeText(canvas)
    const motion = new ShotMotion()
    const ctx = canvas.getContext('2d')
    const frames = 45

    function paint(frame: number) {
      draw({
        ctx,
        width: 1080,
        height,
        frame,
        frames: 900,
        seconds: frame / 30,
        progress: frame / 899,
        fps: 30,
        trackText: capture.trackText,
        print,
        localFrame: frame,
        elapsed: frame / 30,
        duration: frames / 30,
        t: frame / (frames - 1),
      })
      const marks = capture.finish()

      assert.equal([...marks].filter(([key, box]) => typeof key === 'symbol' && box).length, 2)

      return marks
    }

    paint(41)
    const preview = canvas.toBuffer('image/png')

    if (!print) {
      for (let f = 0; f < frames; f++) {
        motion.add(f, paint(f))
        if (f % 8 === 7) {
          await new Promise<void>((resolve) => setImmediate(resolve))
        }
      }

      motion.check('worked shot', 'Afterglow', 5)
    }

    paint(0)
    paint(41)
    assert.deepEqual(canvas.toBuffer('image/png'), preview)
  }
})
