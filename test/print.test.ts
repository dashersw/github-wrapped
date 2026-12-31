import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { demo } from '../src/cards.ts'
import { directFilms, story, type Surface } from '../src/director.ts'
import { sequence } from '../src/sequence.ts'
import { render } from '../src/studio.ts'
import { observeText, printProblems } from '../src/text-motion.ts'

function lettering({ ctx, height, trackText }: Surface) {
  ctx.fillStyle = '#ffeecc'
  ctx.fillRect(0, 0, 1080, height)
  ctx.font = 'bold 84px sans-serif'
  ctx.fillStyle = '#181614'
  const draw = () => ctx.fillText('Open the gate', 130, height - 108)

  if (trackText) {
    trackText('caption', draw)
  } else {
    draw()
  }
}

function page(cover: number, panel = '#181614') {
  const canvas = createCanvas(1080, 1350)
  const capture = observeText(canvas, undefined, true)
  const ctx = canvas.getContext('2d')

  lettering({ ctx, width: canvas.width, height: canvas.height })
  ctx.fillStyle = panel
  ctx.fillRect(0, canvas.height - cover, canvas.width, cover)

  return printProblems(capture.finish(), 'Print 2')
}

test('even a matching footer can hide descenders while leaving the letter interiors intact', () => {
  assert.match(page(108)[0], /Print 2.*lettering/)
  assert.match(page(108, '#ffeecc')[0], /Print 2.*lettering/)
  assert.deepEqual(page(64), [])
})

test('poster tracking also covers the top margin and does not print confidential text', () => {
  const canvas = createCanvas(1080, 1350)
  const capture = observeText(canvas, undefined, true)
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.fillStyle = '#000'
  ctx.font = '100px sans-serif'
  capture.trackText('headline', () => ctx.fillText('Hidden details', 150, 100))
  ctx.fillRect(0, 0, 1080, 54)

  const [message] = printProblems(capture.finish(), 'Print 1')

  assert.match(message, /Print 1.*headline/)
  assert.doesNotMatch(message, /Hidden details/)
})

test('intentional background fragments and repeated passes behind a visible line are allowed', () => {
  const canvas = createCanvas(1080, 1350)
  const ctx = canvas.getContext('2d')
  const capture = observeText(canvas, undefined, true)
  const frame = { ctx, width: canvas.width, height: canvas.height, trackText: capture.trackText }

  lettering(frame)
  ctx.fillText('Spine', 990, 650)
  ctx.fillText('Details', 220, 450)
  lettering(frame)

  assert.deepEqual(printProblems(capture.finish(), 'Print 3'), [])
})

function outputs() {
  const shots = [{ at: 0, layout: 'gate', motion: 'open', poster: { t: 0.9 }, draw: lettering }]
  const films = [
    sequence({
      title: 'The orchard',
      shots,
      overlay({ ctx, height }) {
        ctx.fillStyle = '#181614'
        ctx.fillRect(0, height - 108, 1080, 108)
      },
    }),
    sequence({
      title: 'The harvest',
      kind: 'stats',
      shots: [
        {
          ...shots[0],
          poster(surface: Surface) {
            lettering(surface)
            surface.ctx.fillRect(0, 1200, 1080, 150)
          },
        },
      ],
    }),
  ]

  return directFilms(() => films, story(demo(2026), 2026, 'Example', false), new Map())
}

test('a responsive print keeps its text roles through the overlay and still appears in the storyboard', async (t) => {
  const warning = t.mock.method(console, 'warn', () => {})
  const [film] = await outputs()
  let shown = 0

  for await (const card of film.reviewPrints!()) {
    assert.equal(card.height, 1350)
    shown++
  }

  assert.equal(shown, 1)
  assert.match(warning.mock.calls[0].arguments[0], /Reel 1 poster 1.*caption/)
})

test('both export paths report all bad prints before the first file or video frame', async () => {
  for (const cardsOnly of [true, false]) {
    const groups = await outputs()
    const ready = groups.map((group) => ({
      ...group,
      checkMotion: async () => {},
    }))

    await assert.rejects(render(ready, import.meta.filename, cardsOnly), (e: Error) => {
      assert.match(e.message, /Reel 1 poster 1.*caption/)
      assert.match(e.message, /Reel 2 poster 1.*caption/)

      return true
    })
  }
})
