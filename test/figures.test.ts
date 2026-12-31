import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { facts } from '../src/cards.ts'
import { directFilms, story, type Surface } from '../src/director.ts'
import { peakCopy } from '../src/figures.ts'
import { observeText } from '../src/text-motion.ts'

const days = Array<number>(365).fill(0)

days[23] = 24
const data = { days, hours: [1234, ...Array<number>(23).fill(0)], projects: 1, private: 0 }
const copy = facts(data, 2025)
const day = copy.find((f) => f.stat === 'day')!
const hour = copy.find((f) => f.stat === 'hour')!

test('a date shown twice cannot stand in for the count, even when both contain the same digits', (t) => {
  const warning = t.mock.method(console, 'warn', () => {})
  const reader = peakCopy(copy)

  reader.read(day.line1)
  reader.read(day.line1.toUpperCase())
  reader.frame()
  reader.read(day.line2)
  reader.frame()
  reader.finish('Finale')
  assert.equal(warning.mock.callCount(), 1)
  assert.match(warning.mock.calls[0].arguments[0], /Finale shows the peak day/)
  assert.doesNotMatch(warning.mock.calls[0].arguments[0], /January|24/)
  reader.read(day.line1)
  reader.read(day.line2)
  reader.frame()
  reader.finish('Next cue')
  assert.equal(warning.mock.callCount(), 1)
})

test('a readable pair can land after the entrance, with localized digit grouping', (t) => {
  const warning = t.mock.method(console, 'warn', () => {})
  const reader = peakCopy(copy)

  for (const digits of ['1,234', '1.234', '1\u202f234', '1234']) {
    reader.read(hour.line1)
    reader.frame()
    reader.read(hour.line1)
    reader.read(digits + ' commits')
    reader.frame()
    reader.finish('Shot')
  }

  assert.equal(warning.mock.callCount(), 0)
  reader.read('January')
  reader.read('124')
  reader.frame()
  reader.finish('Month')
  assert.equal(warning.mock.callCount(), 1)
})

test('visible text survives grouping and a covered number gets no credit', () => {
  const canvas = createCanvas(600, 600)
  const visible: string[] = []
  const capture = observeText(canvas, (line) => visible.push(line))
  const c = canvas.getContext('2d')

  c.fillStyle = '#fff'
  c.fillRect(0, 0, 600, 600)
  c.fillStyle = '#000'
  c.font = '60px sans-serif'
  capture.trackText('headline', () => c.fillText(day.line1, 50, 200))
  capture.trackText('caption', () => c.fillText(day.line2, 50, 400))
  c.fillStyle = '#fff'
  c.fillRect(0, 300, 600, 200)
  capture.finish()
  assert.deepEqual(visible, [day.line1])
})

test('the fast storyboard and the corresponding stats poster each report a missing value', async (t) => {
  const warning = t.mock.method(console, 'warn', () => {})
  const paint = ({ ctx }: Surface) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 1080, 1920)
    ctx.font = '80px sans-serif'
    ctx.fillStyle = '#000'
    ctx.fillText(day.line1, 160, 450)
    ctx.fillText(day.line1, 160, 630)
  }

  const cues = [{ at: 0, layout: 'window', motion: 'lift' }]
  const films = await directFilms(
    () => [
      { chapter: { title: 'The start', kind: 'stories', cues }, posters: [paint], frame: paint },
      { chapter: { title: 'The year', kind: 'stats', cues }, posters: [paint], frame: paint },
    ],
    story(data, 2025, 'Test', false),
    new Map(),
  )

  for (const film of films) {
    await film.review!([])

    for await (const card of film.posters) {
      assert.equal(card.height, 1350)
    }
  }

  assert.equal(warning.mock.callCount(), 2)
  assert.match(warning.mock.calls[0].arguments[0], /Finale cue 1/)
  assert.match(warning.mock.calls[1].arguments[0], /Finale poster 1/)
})
