import assert from 'node:assert/strict'
import test from 'node:test'
import { checkScore, requireMusic } from '../src/audio.ts'
import { render } from '../src/studio.ts'

const second = 12000 * 2

// Numeric channel pairs only. No generator, files or external audio service.
function mix(left: number, right: number) {
  const pcm = new Int16Array(30 * second)

  for (let i = 0; i < pcm.length; i += 2) {
    pcm[i] = left
    pcm[i + 1] = right
  }

  return pcm
}

test('rejects audible stereo that collapses on mono playback', () => {
  assert.throws(() => checkScore(mix(500, -500), 6), /Reel 6 has complete mono cancellation/)
  assert.throws(() => checkScore(mix(800, -400), 3), /Reel 3 has 10.0 dB mono cancellation/)
})

test('reports a sustained cancelled passage even when the rest is centered', () => {
  const data = mix(600, 600)

  for (let i = 11 * second; i < 13 * second; i += 2) {
    data[i + 1] *= -1
  }

  assert.throws(() => checkScore(data, 2), /mono cancellation at 11–13s/)
})

test('allows centered, panned and decorrelated tracks, brief effects and quiet decays', () => {
  assert.doesNotThrow(() => checkScore(mix(500, 500), 1))
  assert.doesNotThrow(() => checkScore(mix(500, 0), 1))
  const wide = mix(500, 500)

  for (let i = 1; i < wide.length; i += 4) {
    wide[i] *= -1
  }

  assert.doesNotThrow(() => checkScore(wide, 1))
  const accents = mix(1000, 1000)

  for (let i = 0; i < second; i += 2) {
    accents[i + 1] = -1000
  }

  for (let i = 7 * second; i < 10 * second; i += 2) {
    accents[i] = 50
    accents[i + 1] = -50
  }

  assert.doesNotThrow(() => checkScore(accents, 1))
})

test('a scored proof requires all tracks, while an intentional silent series is allowed', () => {
  assert.throws(() => requireMusic([undefined], true), /Missing soundtrack for reel 1/)
  assert.doesNotThrow(() => requireMusic([undefined], true, { optional: true }))
})

test('a scored proof reports missing music and picture errors in the same pass', async () => {
  const output = {
    frames: [],
    posters: [],
    checkMotion: async () => {
      throw new Error('Movement missing.')
    },
  }

  await assert.rejects(
    render([output, output], import.meta.filename, true, { requireScores: true }),
    /Missing soundtrack for reel 1\.\nMissing soundtrack for reel 2\.\nMovement missing\.\nMovement missing\./,
  )
})
