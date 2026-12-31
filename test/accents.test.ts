import assert from 'node:assert/strict'
import test from 'node:test'
import { accents, audition, envelope, reviewScore } from '../src/accents.ts'
import { rate } from '../src/audio.ts'

test('motion from the score is frame accurate, seekable and bounded by the reel', () => {
  const pulse = new Int16Array(32 * rate * 2)

  for (let i = 0; i < 120; i++) {
    pulse[2 * (rate * 2 + i) + 1] = Math.round(9000 * Math.sin(i / 3))
    pulse[2 * (rate * 31 + i)] = 31000
  }

  const at = envelope(pulse)
  const quiet = { attack: 0, bass: 0, middle: 0, treble: 0 }

  assert.deepEqual(at(59), quiet)
  const peak = at(60)

  assert.equal(peak.attack, 1)
  assert.ok(peak.treble > 0)
  assert.ok(at(61).attack > at(63).attack && at(63).attack > at(72).attack)
  assert.deepEqual(at(-1), quiet)
  assert.deepEqual(at(900), quiet)
  assert.deepEqual(at(60), peak)
  assert.deepEqual(envelope(pulse.subarray(0, rate * 60))(60), peak)
  assert.throws(() => at(60.5), /integer/)
  assert.throws(() => at(NaN), /integer/)
  assert.deepEqual(envelope(new Int16Array(30 * rate * 2))(105), quiet)

  for (let i = 0; i < 900; i++) {
    assert.ok(Object.values(at(i)).every((v) => v >= 0 && v <= 1))
  }
})

test('the three visual bands distinguish bass, middle and treble gestures', () => {
  const pcm = new Int16Array(3 * rate * 2)

  for (const [second, hz] of [70, 750, 4450].entries()) {
    for (let i = 0; i < rate / 2; i++) {
      pcm[2 * (second * rate + i)] = Math.round(10000 * Math.sin((i * 2 * Math.PI * hz) / rate))
    }
  }

  const at = envelope(pcm)

  for (const [i, name] of (['bass', 'middle', 'treble'] as const).entries()) {
    assert.ok(at(i * 30 + 6)[name] > 0.95)
    assert.ok(at(i * 30 + 6)[name] > at(((i + 1) % 3) * 30 + 6)[name])
    assert.ok(at(i * 30 + 6)[name] > at(((i + 2) % 3) * 30 + 6)[name])
  }
})

test('mark strikes across channels and a quiet entrance without mistaking sustained music for beats', () => {
  const stereo = new Int16Array(30 * rate * 2)
  const tone = (at: number, duration: number, hz: number, volume: number, ch: number) => {
    for (let i = 0; i < duration * rate; i++) {
      stereo[2 * (at * rate + i) + ch] += Math.round(
        volume * Math.sin((2 * Math.PI * hz * i) / rate),
      )
    }
  }

  tone(1, 8, 100, 15000, 0)
  tone(4.5, 0.12, 3500, 3500, 1)
  tone(4.55, 0.1, 800, 4000, 0)
  tone(11, 1, 440, 1200, 1)
  tone(26.5, 0.4, 110, 18000, 0)
  assert.deepEqual(accents(stereo), [30, 135, 330, 795])
})

test('the accent finder leaves silence alone and bounds the number and spacing of suggestions', () => {
  const stereo = new Int16Array(30 * rate * 2)

  assert.deepEqual(accents(stereo), [])

  for (let i = 0; i < stereo.length; i += Math.floor(rate / 2)) {
    stereo[i] = 31000
  }

  const frames = accents(stereo)

  assert.equal(frames.length, 24)
  assert.ok(frames.every((f, i) => f >= 0 && f < 900 && (!i || f - frames[i - 1] >= 11)))
})

test('highlights a sparse opening but leaves a brief pickup and hard-panned music alone', (t) => {
  const second = rate * 2
  const pcm = new Int16Array(second * 30).fill(4000)

  pcm.fill(0, 0, second)
  assert.deepEqual(audition(pcm).listenFor, [])

  for (const t of [2, 4, 7]) {
    pcm.fill(0, t * second, (t + 1) * second)
  }

  const review = audition(pcm)

  assert.match(review.listenFor.join(' '), /4 gaps occupy 4\.0s of the first 8s/)
  assert.deepEqual(review.frames, accents(pcm))
  const warning = t.mock.method(console, 'warn', () => {})

  reviewScore(pcm, 3)
  assert.match(warning.mock.calls[0].arguments.join(' '), /reel 3\. 4 gaps occupy 4\.0s/)

  for (let i = 0; i < pcm.length; i += 2) {
    pcm[i] = 4000
  }

  assert.deepEqual(audition(pcm).listenFor, [])
  reviewScore(pcm, 4)
  assert.equal(warning.mock.callCount(), 1)
})

test('suggests a listening window for repeated dynamics, with no loop claim for silence or a steady signal', () => {
  const data = new Int16Array(30 * rate * 2)

  assert.deepEqual(audition(data).listenFor, [])
  assert.deepEqual(audition(data.fill(4500)).listenFor, [])

  for (let i = 0; i < data.length; i += 2) {
    const n = (i / 2) % rate
    const value =
      n < rate / 4
        ? n % 2
          ? 6000
          : -6000
        : n < rate / 2
          ? n % 18 < 9
            ? 5000
            : -5000
          : n < rate * 0.75
            ? 4000
            : 0

    data[i] = data[i + 1] = value
  }

  const review = audition(data)

  assert.equal(review.listenFor.length, 1)
  assert.match(review.listenFor[0], /similar pattern every \d+s from .*s/)
  assert.deepEqual(review.frames, accents(data))
})

test('flags three repeats of a long phrase after a pickup and skips a pair followed by a new phrase', () => {
  const ticks = rate / 100
  const phrase = 800
  const samples = new Int16Array(rate * 2 * 30)
  const studio = (repeat: boolean) => {
    for (let tick = 0; tick < 3000; tick++) {
      const t = tick - 500
      const slot = t >= 0 && (repeat || t < phrase * 2) ? t % phrase : tick
      const bar = Math.floor(slot / 10)
      const volume = 5500 + 4200 * Math.cos(0.7 * bar * bar + bar)
      const period = 5 + ((((bar * 17 + 3) % 70) + 70) % 70)

      for (let j = 0; j < ticks; j++) {
        const sample = (tick * ticks + j) * 2

        samples[sample] = samples[sample + 1] = Math.round(
          volume * Math.sin((j * 2 * Math.PI) / period),
        )
      }
    }

    return audition(samples)
  }

  assert.deepEqual(studio(false).listenFor, [])
  const { listenFor, frames } = studio(true)

  assert.equal(listenFor.length, 1)
  assert.match(listenFor[0], /every 8s from 5–30s/)
  assert.deepEqual(frames, accents(samples))
})

test('listen for a recurring phrase despite attack variation, with no change to onset timing', () => {
  function varyingAttacks(repetitions: number) {
    const data = new Int16Array(rate * 30 * 2)
    let seed = 6841

    for (let tick = 0; tick < 3000; tick++) {
      const repeat = Math.floor(tick / 400)
      const position = repeat < repetitions ? tick % 400 : tick
      const bar = Math.floor(position / 20)
      const period = 5 + ((bar * 17 + 3) % 70)

      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const volume =
        5300 + 3600 * Math.sin(0.71 * bar * bar + bar) + 4600 * (seed / 4294967296 - 0.5)

      for (let j = 0; j < rate / 100; j++) {
        const x = 2 * ((tick * rate) / 100 + j)

        data[x] = data[x + 1] = Math.round(volume * Math.sin((j * 2 * Math.PI) / period))
      }
    }

    return data
  }

  const repeated = varyingAttacks(8)
  const review = audition(repeated)

  assert.match(review.listenFor.join(' '), /every 4s from/)
  assert.deepEqual(review.frames, accents(repeated))
  assert.deepEqual(audition(varyingAttacks(3)).listenFor, [])
})
