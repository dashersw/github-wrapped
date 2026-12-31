import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas'
import { observeArtwork } from '../src/art-motion.ts'

type Draw = (ctx: SKRSContext2D, x: number, frame: number) => void

function jumps(draw: Draw, positions: number[], cuts: number[] = []) {
  const canvas = createCanvas(1080, 1920)
  const ctx = canvas.getContext('2d')
  const capture = observeArtwork(canvas)
  const frames = []

  for (const [frame, x] of positions.entries()) {
    ctx.reset()
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 1080, 1920)
    ctx.fillStyle = '#111'
    draw(ctx, x, frame)

    if (capture.finish(frame === 0 || cuts.includes(frame))) {
      frames.push(frame)
    }
  }

  return frames
}

const burst: Draw = (ctx, x, frame) => {
  ctx.save()
  ctx.translate(x, 850 + frame)
  ctx.rotate(frame / 30)

  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6)
    ctx.fillRect(-10, 0, 20, 110)
  }

  ctx.restore()
}

const rings: Draw = (ctx, x) => {
  for (let r = 50; r <= 210; r += 40) {
    ctx.beginPath()
    ctx.arc(x, 800, r, 0, 2 * Math.PI)
    ctx.stroke()
  }
}

test('detects a side switch in a rotated group, stroked paths and placed images', () => {
  const photo = createCanvas(100, 100)

  photo.getContext('2d').fillRect(0, 0, 100, 100)
  const images: Draw[] = [
    (ctx, x) => ctx.drawImage(photo, x, 700),
    (ctx, x) => ctx.drawImage(photo, x, 700, 140, 130),
    (ctx, x) => ctx.drawImage(photo, 0, 0, 80, 80, x, 700, 100, 100),
  ]

  for (const draw of [burst, rings, ...images]) {
    assert.deepEqual(jumps(draw, [100, 110, 920, 910, 120]), [2, 4])
    assert.deepEqual(jumps(draw, [100, 110, 920, 910, 120], [2, 4]), [])
    assert.deepEqual(jumps(draw, [100, 235, 370, 505, 640, 775, 910]), [])
  }
})

test('ignores a clip, invisible artwork, a source cut and reordered matching marks', () => {
  const images = [createCanvas(120, 120), createCanvas(120, 120)]
  const draw: Draw = (ctx, x, i) => {
    ctx.beginPath()
    ctx.rect(x, 600, 100, 200)
    ctx.clip()
    ctx.globalAlpha = 0
    burst(ctx, x, i)
    ctx.globalAlpha = 1
    ctx.fillStyle = 'transparent'
    ctx.fillRect(x, 650, 200, 200)
    ctx.fillStyle = '#111'
    ctx.drawImage(images[i], x, 600)
    ctx.fillRect(x, 750, 50, 50)
    ctx.fillRect(1000 - x, 750, 50, 50)
  }

  assert.deepEqual(jumps(draw, [100, 900]), [])
})
