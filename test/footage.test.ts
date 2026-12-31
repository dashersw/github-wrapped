import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { contain, cover, footage } from '../src/footage.ts'

const source = 'docs/motion-classic.gif'

test('footage gives the same real frame when cutting, seeking and returning for a poster', async () => {
  const clip = await footage(source, { start: 0.45, duration: 0.6, maxEdge: 500 })

  assert.deepEqual([clip.width, clip.height, clip.frames], [500, 80, 18])
  const first = await clip.frame(0)
  const pixels = Buffer.from(first.data())
  const later = await clip.frame(13)

  assert.equal(first, later)
  assert.notDeepEqual(later.data(), pixels)
  assert.deepEqual((await clip.frame(0)).data(), pixels)
  await assert.rejects(clip.frame(-1), /0 to 17/)
  await assert.rejects(clip.frame(1.4), /0 to 17/)
  await assert.rejects(clip.frame(18), /0 to 17/)
  const pending = clip.frame(10)

  await assert.rejects(clip.frame(7), /before requesting/)
  await pending
  assert.deepEqual((await clip.frame(0)).data(), pixels)
})

test('footage rejects bad sources, out-of-range times and shortened cuts', async () => {
  await assert.rejects(footage('https://example.com/demo.mov', { duration: 1 }), /local/)
  await assert.rejects(footage('docs', { duration: 1 }), /local/)
  await assert.rejects(footage('README.md', { duration: 1 }), /decode/)
  await assert.rejects(footage(source, { start: -1, duration: 1 }), /start/)
  await assert.rejects(footage(source, { duration: NaN }), /seconds/)
  await assert.rejects(footage(source, { duration: 0 }), /seconds/)
  await assert.rejects(footage(source, { duration: 3, maxEdge: 10.1 }), /pixel limit/)
  await assert.rejects(footage(source, { duration: 4, maxEdge: 120 }), /of 120 requested frames/)
})

test('a focused crop fills the frame without stretching and locates callouts at clamped edges', () => {
  const image = createCanvas(300, 100)
  const ink = image.getContext('2d')

  ink.fillStyle = '#ff0000'
  ink.fillRect(0, 0, 290, 100)
  ink.fillStyle = '#ffffff'
  ink.fillRect(290, 0, 10, 100)
  const screen = createCanvas(260, 160)
  const ctx = screen.getContext('2d')
  const box = { x: 20, y: 10, width: 200, height: 100 }
  const pin = cover(ctx, image, box, { x: 1, y: 0, zoom: 2 })

  assert.deepEqual(pin(1, 0), { x: 220, y: 10, visible: true })
  assert.deepEqual(pin(0.75, 0.25), { x: 70, y: 60, visible: true })
  assert.equal(pin(0.65, 0).visible, false)
  assert.equal(pin(0.9, 0.6).visible, false)
  assert.deepEqual([...ctx.getImageData(203, 30, 1, 1).data], [255, 255, 255, 255])
  assert.deepEqual([...ctx.getImageData(190, 30, 1, 1).data], [255, 0, 0, 255])
  assert.equal(ctx.getImageData(11, 60, 1, 1).data[3], 0)
  const center = cover(ctx, image, box)

  assert.deepEqual(center(0.5, 0.5), { x: 120, y: 60, visible: true })
  assert.throws(() => cover(ctx, image, { ...box, width: 0 }), /positive/)
  assert.throws(() => cover(ctx, image, box, { zoom: 0.25 }), /zoom/)
  assert.throws(() => cover(ctx, image, box, { y: 1.2 }), /focus/)
  assert.throws(() => cover(ctx, image, box, { x: Infinity }), /focus/)
})

test('contain keeps both edges of a wide interface and leaves the paper outside it alone', () => {
  const image = createCanvas(240, 80)
  const ui = image.getContext('2d')

  ui.fillStyle = '#eeeeee'
  ui.fillRect(0, 0, 240, 80)
  ui.fillStyle = '#ff0000'
  ui.fillRect(0, 0, 16, 80)
  ui.fillStyle = '#000000'
  ui.fillRect(224, 0, 16, 80)

  const page = createCanvas(200, 200)
  const ctx = page.getContext('2d')

  ctx.fillStyle = '#ffcc00'
  ctx.fillRect(0, 0, 200, 200)

  const mark = contain(ctx, image, { x: 30, y: 20, width: 120, height: 120 })
  const pixel = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]

  assert.deepEqual(mark(0, 0), { x: 30, y: 60, visible: true })
  assert.deepEqual(mark(1, 1), { x: 150, y: 100, visible: true })
  assert.deepEqual(mark(0.25, 0.5), { x: 60, y: 80, visible: true })
  assert.equal(mark(1.001, 0.5).visible, false)
  assert.deepEqual(pixel(32, 80), [255, 0, 0, 255])
  assert.deepEqual(pixel(147, 80), [0, 0, 0, 255])
  assert.deepEqual(pixel(56, 114), [255, 204, 0, 255])
})

test('a tall clip can sit flush against either edge inside a moving transform', () => {
  const screen = createCanvas(40, 100)
  const src = screen.getContext('2d')

  src.fillStyle = '#fff'
  src.fillRect(0, 0, 40, 100)

  const ctx = createCanvas(380, 420).getContext('2d')
  const box = { x: 20, y: 18, width: 220, height: 200 }

  ctx.translate(15, 10)
  const before = ctx.getTransform()
  const mark = contain(ctx, screen, box, { x: 1 })

  assert.deepEqual(ctx.getTransform(), before)
  assert.deepEqual(mark(0, 0), { x: 160, y: 18, visible: true })
  assert.equal(ctx.getImageData(198, 29, 1, 1).data[3], 255)
  assert.equal(ctx.getImageData(45, 80, 1, 1).data[3], 0)
  assert.deepEqual(contain(ctx, screen, box, { x: 0 })(0, 0), { x: 20, y: 18, visible: true })
  assert.throws(() => contain(ctx, screen, box, { y: -1 }), /anchor/)
  assert.throws(() => contain(ctx, screen, { ...box, x: NaN }), /positive/)
  assert.throws(() => contain(ctx, screen, { ...box, height: 0 }), /positive/)
  assert.throws(() => contain(ctx, screen, { ...box, height: Number.MIN_VALUE }), /scale/)
})
