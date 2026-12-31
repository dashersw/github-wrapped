import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { observeArtwork } from '../src/art-motion.ts'
import type { Composition } from '../src/composition.ts'
import { framingNotes, panelScale } from '../src/framing.ts'

function study() {
  const page = createCanvas(1080, 1920)
  const plate = createCanvas(1024, 776)
  const ctx = page.getContext('2d')
  const scale = panelScale()
  const capture = observeArtwork(page, scale.record)

  return (sizes: number[], kind: 'screen' | 'drawing', dx = 0) => {
    for (const [i, s] of sizes.entries()) {
      ctx.reset()
      ctx.fillStyle = '#ffae22'
      ctx.fillRect(0, 0, page.width, page.height)
      ctx.fillStyle = '#311322'
      ctx.beginPath()
      ctx.arc(540, 950, 720, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.rect(-20, 110, 1150, 1595)
      ctx.clip()
      ctx.globalAlpha = 0.05
      ctx.fillRect(-10, 245, 1240, 1430)
      ctx.globalAlpha = 1
      ctx.translate(540 + i * dx, 950)
      ctx.rotate(0.17 - 0.043 * i)
      ctx.scale(s, s)
      if (kind === 'drawing') {
        ctx.beginPath()
        ctx.roundRect(-512, -388, 1024, 776, 58)
        ctx.fill()
      } else {
        ctx.drawImage(plate, -512, -388)
      }

      capture.finish(true)
      scale.sample()
    }

    return scale.finish()
  }
}

test('reads physical dimensions of the dominant panel through a rotation and a camera move', () => {
  const shoot = study()
  const decline = [1.25, 1.1, 0.95, 0.84, 0.83]

  assert.equal(shoot(decline, 'screen'), 'wider')
  assert.equal(shoot([...decline].reverse(), 'drawing'), 'closer')
  assert.equal(shoot([1, 1, 1, 1, 1], 'drawing'), undefined)
  assert.equal(shoot(decline, 'screen', 110), undefined)
  assert.equal(shoot([0.83, 1.05, 1.1, 1.24, 1], 'screen'), undefined)
  assert.equal(shoot([0.83, 0.98, 1.1, 1.23, 0.25], 'screen'), undefined)
  assert.equal(shoot([0.88, 1.24], 'screen'), undefined)
})

test('camera prompts stay local unless the movement dominates the entire edit', () => {
  const retreat = Array.from({ length: 4 }, () => ({ framing: 'wider' }) as Composition)
  const approach = Array.from({ length: 4 }, () => ({ framing: 'closer' }) as Composition)

  assert.match(
    framingNotes([retreat, retreat.slice(0, 3).concat({}), []])[0],
    /story edit.*pull back.*7 of 8/,
  )
  const pair = framingNotes([retreat, approach, []])

  assert.equal(pair.length, 2)
  assert.match(pair[0], /Reel 1.*pull back/)
  assert.match(pair[1], /Reel 2.*move closer/)
  assert.deepEqual(framingNotes([retreat.slice(0, 3), []]), [])
  assert.deepEqual(framingNotes([retreat.concat({}, {})]), [])
  assert.deepEqual(framingNotes([]), [])
})
