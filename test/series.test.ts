import test from 'node:test'
import assert from 'node:assert/strict'
import { demo } from '../src/cards.ts'
import { directFilms, story, type Film } from '../src/director.ts'
import {
  checkSeries,
  fps,
  frames,
  productIndex,
  shotStarts,
  startFrame,
  type Chapter,
} from '../src/series.ts'

const products = productIndex([
  { name: 'Field Notes', source: 'https://example.org/launch' },
  { name: 'Light Meter', source: 'user-confirmed' },
])
const input = story(demo(2026), 2026, 'Example', false)

type TestCue = { at: number; product?: string }

function volume(title: string, beats: TestCue[], kind: Chapter['kind'] = 'stories'): Film {
  const cues = beats.map((beat, i) => ({
    ...beat,
    layout: 'composition ' + i,
    motion: 'action ' + i,
  }))

  return {
    chapter: { title, cues, kind },
    posters: cues.map(() => () => {}),
    frame() {},
  }
}

const first = volume('Launches', [{ at: 2, product: 'Field Notes' }])
const second = volume('Tools', [{ at: 2 }, { at: 7, product: 'Light Meter' }])
const finale = volume('Numbers', [{ at: 2 }, { at: 6 }], 'stats')

test('all 900 cue times and the millisecond accent list seek to the intended frame', () => {
  for (let frame = 0; frame < frames; frame++) {
    assert.equal(startFrame(frame / fps), frame)
    assert.equal(startFrame(Math.floor((1000 * frame) / fps) / 1000), frame)
    assert.equal(startFrame((frame + 0.001) / fps), frame + 1)
  }

  assert.deepEqual(shotStarts([{ at: 8.3 }, { at: 16.1 }, { at: 16.6 }]), [249, 483, 498])
})

test('a repeated cut grid suggests reviewing the music while leaving the edit to the director', (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const reel = (title: string, delta: number) =>
    volume(
      title,
      [2, 6, 11, 15, 20, 25].map((at) => ({ at: at + delta })),
    )
  const pair = [reel('Alpha', 0), reel('Beta', 0.04)]

  checkSeries([...pair, finale], productIndex([]))
  checkSeries([...pair, reel('Gamma', 0.9), finale], productIndex([]))
  assert.equal(warn.mock.callCount(), 0)
  checkSeries([...pair, reel('Gamma', 0.06), reel('Delta', 0.9), finale], productIndex([]))
  assert.equal(warn.mock.callCount(), 1)
  assert.match(warn.mock.calls[0].arguments[0], /reels 1, 2, 3 share the same cut times/)
})

test('a series requires a documented inventory, even when there were no launches', () => {
  assert.throws(() => productIndex(undefined), /Research/)
  assert.throws(() => productIndex([{ name: 'One', source: 'file:///private' }]), /public source/)
  assert.throws(() => productIndex([{ name: '', source: 'user-confirmed' }]), /distinct/)
  assert.throws(
    () =>
      productIndex([
        { name: 'One', source: 'user-confirmed' },
        { name: ' ONE ', source: 'user-confirmed' },
      ]),
    /distinct/,
  )
  assert.doesNotThrow(() =>
    checkSeries([volume('An experiment', [{ at: 2 }]), finale], productIndex([])),
  )
})

test('personal series reject single reels, misplaced finales and untitled demo films', async () => {
  const single = { frame() {} }

  await assert.rejects(
    directFilms(() => [single], input, products),
    /separate/,
  )
  await assert.rejects(
    directFilms(() => [single, single], input, products),
    /chapter title/,
  )
  assert.throws(() => checkSeries([first, second], products), /stats chapter/)
  assert.throws(() => checkSeries([first, finale, second], products), /stats chapter/)
  assert.throws(() => checkSeries([first, first, second, finale], products), /unique/)
  const outputs = await directFilms(() => [first, second, finale], input, products)

  assert.equal(outputs.length, 3)
})

test('reconcile product scenes by name and reject omissions, unknowns and products in the finale', () => {
  assert.throws(() => checkSeries([first, finale], products), /inventory entries 2/)
  assert.throws(
    () => checkSeries([volume('Launches', [{ at: 2, product: 'Other' }]), finale], products),
    /inventoried/,
  )
  assert.throws(
    () =>
      checkSeries([first, volume('Stats', [{ at: 2, product: 'Light Meter' }], 'stats')], products),
    /before the stats/,
  )
  const together = volume('Products', [
    { at: 2, product: 'field notes' },
    { at: 5, product: 'Light Meter' },
  ])

  assert.doesNotThrow(() => checkSeries([together, finale], products))
})

test('a cue needs its own poster, increasing time and room to read a product', () => {
  assert.throws(() => checkSeries([{ ...first, posters: [] }, finale], products), /poster/)

  for (const at of [NaN, -1, 29.99, 30, 31]) {
    assert.throws(() => checkSeries([volume('Beat', [{ at }]), finale], products), /Cue times/)
  }

  assert.throws(
    () => checkSeries([volume('Beat', [{ at: 4 }, { at: 4 }]), finale], products),
    /Cue times/,
  )

  for (const cues of [
    [{ at: 1, product: 'Field Notes' }, { at: 3 }],
    [{ at: 28, product: 'Field Notes' }],
  ]) {
    assert.throws(() => checkSeries([volume('Beat', cues), finale], products), /three seconds/)
  }
})

test('series require variety in both staging and movement, including the finale', () => {
  const story = volume(
    'Scenes',
    [2, 6, 10, 14, 18, 22, 26].map((at) => ({ at })),
  )
  const cues = story.chapter!.cues
  const check = () => checkSeries([story, finale], productIndex([]))

  assert.doesNotThrow(check)
  cues[1].layout = ' Composition 0 '
  assert.throws(check, /layout/)
  cues[1].layout = 'split'
  cues[1].motion = ''
  assert.throws(check, /motion/)

  for (const [i, cue] of cues.entries()) {
    cue.motion = ['iris', 'pan'][i % 2]
  }

  assert.throws(check, /motion/)

  for (const [i, cue] of cues.entries()) {
    cue.layout = ['bleed', 'type', 'split'][i % 3]
    cue.motion = ['iris', 'pan', 'fold'][i % 3]
  }

  assert.throws(check, /layout/)
  cues[3].layout = 'overhead'
  assert.doesNotThrow(check)
  const stats = volume('Data', [{ at: 2 }, { at: 9 }], 'stats')

  stats.chapter!.cues[1].motion = 'action 0'
  assert.throws(() => checkSeries([story, stats], productIndex([])), /motion/)
})

test('review sheets sample each real shot and the opener without advancing the video', async () => {
  const drawn: number[] = []
  const film = volume('Scenes', [{ at: 2 }, { at: 15 }])

  film.frame = ({ ctx, frame, width, height }) => {
    drawn.push(frame)
    ctx.fillStyle = frame < 60 ? '#ff0000' : frame < 450 ? '#00ff00' : '#000000'
    ctx.fillRect(0, 0, width, height)
  }

  const [output] = await directFilms(() => [film, finale], input, productIndex([]))
  const sheet = await output.review!()

  assert.equal(drawn.length, 15)
  assert.ok(
    drawn[4] < 60 && drawn[5] >= 60 && drawn[9] < 450 && drawn[10] >= 450 && drawn[14] < 900,
  )
  const colorAt = (y: number) => sheet.data().readUInt32BE((y * sheet.width + 50) * 4)

  assert.deepEqual([colorAt(50), colorAt(310), colorAt(570)], [0xff0000ff, 0x00ff00ff, 0x000000ff])

  for await (const pixels of output.frames) {
    assert.equal(pixels.readUInt32BE(0), 0xff0000ff)
    break
  }

  assert.equal(drawn.at(-1), 0)
})
