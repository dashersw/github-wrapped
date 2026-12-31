import assert from 'node:assert/strict'
import test from 'node:test'
import { keyframes } from '../src/keyframes.ts'

test('the first and last poses hold, including a two-key path sampled out of order', () => {
  const azimuth = keyframes([2, 45], [12, -15])
  const degrees: [number] = azimuth(7)

  assert.deepEqual(degrees, [15])
  assert.deepEqual(azimuth(20), [-15])
  assert.deepEqual(azimuth(-20), [45])
  assert.deepEqual(azimuth(4.5), [35.625])
  assert.deepEqual(azimuth(2), [45])
  assert.deepEqual(azimuth(12), [-15])
  assert.deepEqual(azimuth(7), degrees)
})

test('the camera crosses a detail with continuous velocity and lets another channel settle', () => {
  const crop = keyframes([0.11, 461, 1290, -3], [0.37, 488, 1128, 0], [0.81, 660, 704, 0])
  const pose: [number, number, number] = crop(0.37)
  const dt = 0.000001

  assert.deepEqual(pose, [488, 1128, 0])

  for (const [i, value] of pose.entries()) {
    const incoming = (value - crop(0.37 - dt)[i]) / dt
    const outgoing = (crop(0.37 + dt)[i] - value) / dt

    assert.ok(Math.abs(incoming - outgoing) < 0.05)
    assert.ok(i === 2 ? outgoing === 0 : Math.abs(outgoing) > 50)
  }

  assert.equal(crop(0.6)[2], 0)
})

test('unevenly timed beats, holds and turns stay within each pair of authored bounds', () => {
  const keys = [
    [0, -50, 0],
    [0.002, -1, 28],
    [0.78, 0, 29],
    [0.79, 0, 22],
    [0.92, 0.1, 22],
    [1, 0, 21],
  ] as const
  const path = keyframes(...keys)

  for (const [i, [t, x, y]] of keys.entries()) {
    assert.deepEqual(path(t), [x, y])
    if (i === 0) {
      continue
    }

    const [start, a, b] = keys[i - 1]

    for (let frame = 0; frame < 100; frame++) {
      const [u, v] = path(start + ((t - start) * frame) / 100)

      assert.ok(u >= Math.min(a, x) && u <= Math.max(a, x))
      assert.ok(v >= Math.min(b, y) && v <= Math.max(b, y))
    }
  }
})

test('sampling and editing are independent of earlier results and pose mutations', () => {
  const from: [number, number] = [12, 208]
  const path = keyframes(from, [48, 302])

  from[0] = 15
  from[1] = 100
  path(12)[0] = 666
  path(48)[0] = 555
  assert.deepEqual(path(12), [208])
  assert.deepEqual(path(48), [302])
  assert.deepEqual(path(30), [255])
})

test('invalid paths and clock values are rejected before reaching the canvas', () => {
  assert.throws(() => keyframes([1, 2], [1, 3]), /increasing/)
  assert.throws(() => keyframes([0, 0], [2, 2], [1, 3]), /increasing/)
  assert.throws(() => keyframes([1, 0], [2, NaN]), /finite/)
  assert.throws(() => keyframes([1, 0], [2, 3])(Infinity), /finite/)
  // @ts-expect-error a director loaded as plain JS can supply incomplete poses
  assert.throws(() => keyframes([0, 44, 80], [1, 22]), /equal-length/)
  // @ts-expect-error a director might provide only a starting pose
  assert.throws(() => keyframes([0, 0]), /two or more/)
})
