import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createCanvas } from '@napi-rs/canvas'
import issue from '../examples/issue.ts'
import { numbers } from '../examples/numbers.ts'
import { demo } from '../src/cards.ts'
import { drawFrame, story } from '../src/director.ts'
import { checkSeries, productIndex, shotStarts } from '../src/series.ts'
import { compareStudy } from '../src/study.ts'
import { observeText, printProblems } from '../src/text-motion.ts'
import type { Config } from '../src/types.ts'

const config: Config = JSON.parse(
  readFileSync(new URL('../examples/issue.json', import.meta.url), 'utf8'),
)
const input = story(demo(2024), 2024, '@edition', true, config)

test('both sides of the fictional issue follow the series plan and print the correct year', async () => {
  const films = await issue(input)

  checkSeries(films, productIndex(config.products))
  assert.deepEqual(
    films.map((f) => [f.chapter?.title, f.posters?.length]),
    [
      ['Off hours', 6],
      ['On air', 6],
    ],
  )
  const canvas = createCanvas(1080, 1350)
  const ctx = canvas.getContext('2d')
  const copy: string[] = []
  const capture = observeText(canvas, (line) => copy.push(line), true)
  const pages: string[][] = []

  for (const film of films) {
    for (const draw of film.posters!) {
      ctx.reset()
      copy.length = 0
      await draw({ ctx, width: 1080, height: 1350, trackText: capture.trackText })
      const marks = capture.finish()

      assert.ok(copy.some((s) => s.includes('2024')))
      assert.ok(copy.includes('@edition'))
      assert.ok(!copy.some((s) => s.includes('2026')))
      assert.equal([...marks].filter(([key, box]) => typeof key === 'symbol' && box).length, 2)
      assert.deepEqual(printProblems(marks, String(pages.length)), [])
      pages.push([...copy])
      await setImmediate()
    }
  }

  const facts = input.facts
  const fact = (key: string) => facts.find((f) => f.stat === key)!
  const hour = fact('hour')

  assert.ok(pages[6].includes(hour.line2))
  assert.ok(pages[6].join(' ').includes(hour.line1))
  assert.ok(pages[7].includes(fact('day').line2))

  for (const word of fact('day').line1.split(' ')) {
    assert.ok(pages[7].includes(word))
  }

  assert.ok(pages[8].includes(fact('streak').line1.split(' ')[0]))
  assert.ok(pages[9].includes(String(input.stats.projects)))
  assert.ok(pages[10].includes(fact('month').line1))
  assert.ok(pages[10].includes(fact('month').line2.split(' ')[0]))
  assert.ok(pages[11].includes(fact('commits').title.split(' ')[0]))
  assert.ok(pages[11].includes(fact('commits').line1.split(' ')[0]))
})

test('the moving domino rack leaves room for both lines through the handoff', async () => {
  const film = numbers(input)
  const [, , start, end] = shotStarts(film.chapter!.cues)
  const canvas = createCanvas(1080, 1920)
  const ctx = canvas.getContext('2d')
  const capture = observeText(canvas)

  for (const t of [0, 0.28, 0.4, 0.49, 0.53, 0.57, 0.61, 0.64, 0.76, 0.8, 1]) {
    await drawFrame(
      film.frame,
      canvas,
      start + Math.round(t * (end - start - 1)),
      capture.trackText,
    )
    const ink = capture.finish()
    // Read the divider above the lettering, independent of the animator's curve.
    const row = ctx.getImageData(0, 200, 1080, 1).data
    let edge = 0

    while (row[4 * edge] > 180) {
      edge++
    }

    assert.ok(edge > 0 && edge < 1080)
    const words = [...ink].filter(([key, box]) => typeof key === 'symbol' && box)

    assert.equal(words.length, 2)

    for (const [, box] of words) {
      assert.ok(
        box && box.x - box.width / 2 >= 30 && box.x + box.width / 2 <= edge - 30,
        'Divider at ' + t,
      )
    }
  }
})

test('the eight-flower illustration rejects a different inventory', () => {
  assert.throws(
    () => numbers({ ...input, stats: { ...input.stats, projects: 10 } }),
    /eight-project/,
  )
})

test('a standalone sketch runs on the real frame clock and gets a fresh print', async () => {
  const ticks: number[][] = []
  const study = await compareStudy(
    {
      async default(f, source) {
        await setImmediate()
        assert.equal(source, input)
        ticks.push([f.frame, f.localFrame, f.duration, f.width, f.height, Number(f.print)])
        f.ctx.fillStyle = f.print ? '#ff0000' : '#00ff00'
        f.ctx.fillRect(0, 0, f.width, f.height)
        f.ctx.translate(1200, 0)
      },
    },
    input,
    'hour',
    3.3,
  )

  assert.deepEqual(
    ticks,
    [0, 33, 63, 98, 93].map((frame, i) => [
      frame,
      frame,
      3.3,
      1080,
      i === 4 ? 1350 : 1920,
      Number(i === 4),
    ]),
  )
  assert.equal(study.width, 1422)
  assert.equal(study.height, 1128)
  const c = study.getContext('2d')

  for (let j = 0; j < 5; j++) {
    const pixel = [...c.getImageData(101 + 276 * j, 145, 1, 1).data]

    assert.deepEqual(pixel, j === 4 ? [255, 0, 0, 255] : [0, 255, 0, 255])
  }
})

test('custom prints and named studies do not require a finished director', async () => {
  const frames: number[] = []
  const sheet = await compareStudy(
    {
      default(f) {
        assert.ok(!f.print)
        frames.push(f.localFrame)
      },
      poster(surface, data) {
        assert.equal(data, input)
        assert.equal(surface.height, 1350)
        surface.ctx.fillStyle = '#ff0000'
        surface.ctx.fillRect(0, 0, 1080, 1350)
      },
    },
    input,
    'swish',
  )

  assert.deepEqual(frames, [0, 40, 76, 119])
  assert.deepEqual([...sheet.getContext('2d').getImageData(1180, 120, 1, 1).data], [255, 0, 0, 255])
})

test('a bad drawing, duration or reference stops before the study is rendered', async () => {
  const sketch = { default: () => assert.fail('unexpected draw') }

  for (const seconds of [-1, 0, 0.02, 30.01, Infinity, NaN]) {
    await assert.rejects(compareStudy(sketch, input, 'day', seconds), /duration/)
  }

  await assert.rejects(compareStudy(sketch, input, 'test'), /reference/)
  await assert.rejects(compareStudy(JSON.parse('{}'), input, 'day'), /drawing function/)
  await assert.rejects(compareStudy({ ...sketch, poster: JSON.parse('false') }, input), /poster/)
})
