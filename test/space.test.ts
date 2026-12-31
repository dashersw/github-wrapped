import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { crossing, exchange, picture, subjectChange } from '../src/space.ts'
import { cellHeight, cellWidth, samples, studyAction, studySpace } from '../src/storyboard.ts'

const top = { x: 540, y: 480, width: 660, height: 190 }
const bottom = { ...top, y: 1440 }

function view(at?: number) {
  const c = createCanvas(108, 192)
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#ffae22'
  ctx.fillRect(0, 0, c.width, c.height)
  if (at !== undefined) {
    ctx.fillStyle = '#161518'
    ctx.fillRect(17, at / 10 - 17, 74, 34)
  }

  return picture(c, 0, 0, c.width, c.height)
}

test('the subject can take the name’s place or make space for it', () => {
  const empty = view()

  assert.equal(exchange(empty, empty, [top], [bottom]), 0)
  assert.equal(exchange(view(1440), empty, [top], [bottom]), 1)
  assert.equal(exchange(empty, view(480), [top], [bottom]), 1)
  assert.equal(exchange(empty, view(480), [top, bottom], [bottom, top]), undefined)
  assert.equal(exchange(empty, empty, [top], [{ ...top, x: 545 }]), undefined)
  assert.equal(exchange(undefined, empty, [top], [bottom]), undefined)
  assert.equal(exchange(empty, empty, [], [bottom]), undefined)
})

test('flag type sweeping over the subject in either direction and locate the closest frame', () => {
  const artwork = view(960)
  const empty = view()
  const line = [top, { ...top, y: 920 }, bottom]
  const readings = line.map((ink) => [{ ...top, y: 250 }, ink])

  assert.deepEqual(crossing(artwork, artwork, readings), { role: 'caption', closest: 1, amount: 1 })
  assert.equal(
    crossing(artwork, artwork, readings.map(([a, b]) => [b, a]).reverse())?.role,
    'headline',
  )
  assert.equal(crossing(artwork, empty, readings), undefined)
  assert.equal(crossing(empty, artwork, readings), undefined)
  assert.equal(crossing(artwork, artwork, [readings[0], readings[2]]), undefined)
  assert.equal(crossing(artwork, artwork, [readings[0], readings[0], readings[2]])?.closest, 1)
  assert.equal(crossing(undefined, artwork, readings), undefined)
  assert.equal(crossing(artwork, artwork, [readings[0], [], readings[2]]), undefined)
  assert.equal(
    crossing(
      artwork,
      artwork,
      readings.map(([a, b]) => [a, { ...b, width: 240 }]),
    ),
    undefined,
  )
  assert.equal(
    crossing(
      artwork,
      artwork,
      readings.map(([a, b], i) => [a, i === 1 ? { ...b, x: 195 } : b]),
    ),
    undefined,
  )
})

test('do not assume a paper color on a full bleed gradient', () => {
  const page = createCanvas(100, 160)
  const ctx = page.getContext('2d')

  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = 'rgb(' + i * 24 + ',110,88)'
    ctx.fillRect(10 * i, 0, 10, 160)
  }

  assert.equal(picture(page, 0, 0, 100, 160), undefined)
})

function draft(count: number, opener: boolean, reveal: boolean) {
  const page = createCanvas(cellWidth * samples.length, cellHeight * (count + Number(opener)))
  const ctx = page.getContext('2d')

  ctx.fillStyle = '#f9ebce'
  ctx.fillRect(0, 0, page.width, page.height)
  if (opener) {
    ctx.fillStyle = '#fb4312'
    ctx.fillRect(0, 0, page.width, cellHeight)
  }

  const shots = Array.from({ length: count }, (_, i) => {
    const y = cellHeight * (i + Number(opener))

    ctx.fillStyle = '#191a19'
    ctx.fillRect(18, y + 47, 110, 37)
    ctx.fillRect(3 * cellWidth + 18, y + 177, 110, 37)
    if (reveal) {
      ctx.fillRect(3 * cellWidth + 18, y + 43, 110, 44)
    }

    return { readings: [[top], [], [], [bottom], []] }
  })

  return { page, shots }
}

test('a series of empty moves produces a review sheet and an advisory, excluding opener and finale', () => {
  const a = draft(5, true, false)
  const b = draft(4, false, false)
  const finale = draft(0, true, false)
  const study = studySpace([a.page, b.page, finale.page], [a.shots, b.shots, []])

  assert.ok(study)
  assert.match(study.warning!, /9 of 9 story scenes/)
  assert.equal(studySpace([a.page], [a.shots])?.warning, undefined)
  assert.equal(studySpace([finale.page], [[]]), undefined)
  // The opening in row one belongs to cue one. The red sting is skipped.
  assert.deepEqual(
    [...study.page.getContext('2d').getImageData(114, 104, 1, 1).data],
    [249, 235, 206, 255],
  )
})

test('real handoffs are still visible on the sheet without a warning', () => {
  const a = draft(5, true, true)
  const b = draft(4, false, true)
  const study = studySpace([a.page, b.page], [a.shots, b.shots])

  assert.ok(study)
  assert.equal(study.warning, undefined)
})

test('review compares the picture outside the labels, backing strips and running header', () => {
  const page = createCanvas(108, 192)
  const ctx = page.getContext('2d')
  const pixels = () => ctx.getImageData(0, 0, page.width, page.height).data
  const before = pixels()
  const change = () => subjectChange(before, pixels(), 108, 192, [top, bottom])

  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 108, 9)
  ctx.fillRect(18, 35, 72, 26)
  ctx.fillRect(18, 131, 72, 26)
  assert.equal(change(), 0)
  ctx.fillRect(10, 78, 70, 32)
  assert.ok(change()! > 0.1)
  assert.equal(
    subjectChange(before, pixels(), 108, 192, [{ x: 540, y: 960, width: 1080, height: 1730 }]),
    undefined,
  )
})

test('quietest story from each chapter is masked only on the study and retains a readable last column', () => {
  const { page, shots } = draft(2, true, false)
  const ctx = page.getContext('2d')
  const stages = shots.map(() => ({ readings: samples.map(() => [top, bottom]) }))

  ctx.fillStyle = '#f87819'
  ctx.fillRect(cellWidth + 2, cellHeight + 95, 140, 50)
  ctx.fillStyle = '#72bc63'
  ctx.fillRect(3 * cellWidth + 30, 2 * cellHeight + 54, 80, 16)
  const original = page.toBuffer('image/png')
  const walls = [...studyAction([page, page], [stages, []])]

  assert.equal(walls.length, 1)
  assert.equal(walls[0].name, 'action-01.jpg')
  assert.deepEqual(
    walls[0].panel.map((row) => [row.reel, row.cue]),
    [[1, 2]],
  )
  const pixel = (col: number) => [
    ...walls[0].wall.getContext('2d').getImageData(104 + col * (cellWidth + 9) + 60, 154, 1, 1)
      .data,
  ]

  assert.deepEqual(pixel(3), [39, 38, 36, 255])
  assert.deepEqual(pixel(4), [114, 188, 99, 255])
  assert.ok(page.toBuffer('image/png').equals(original))
})

test('action review skips missing roles, retains original reel numbers and paginates', () => {
  const { page } = draft(1, false, false)
  const one = { readings: samples.map(() => [top]) }
  const both = { readings: samples.map(() => [top, bottom]) }
  const stages = [[one], ...Array.from({ length: 9 }, () => [both])]
  const walls = [
    ...studyAction(
      stages.map(() => page),
      stages,
    ),
  ]

  assert.deepEqual(
    walls.map((p) => p.name),
    ['action-01.jpg', 'action-02.jpg'],
  )
  assert.deepEqual(
    walls.map((p) => p.panel[0].reel),
    [2, 10],
  )
  assert.equal([...studyAction([page, page], [[], [one]])].length, 0)
})
