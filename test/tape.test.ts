import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { tape } from '../examples/tape.ts'
import { story } from '../src/director.ts'
import { demo } from '../src/cards.ts'
import { observeText, printProblems } from '../src/text-motion.ts'

function season(month: number, peak: number) {
  const data = demo(2024)

  data.days = data.days.map((_, day) => {
    const date = new Date(Date.UTC(2024, 0, day + 1))

    return date.getUTCMonth() === month && date.getUTCDate() === 1 ? peak : 0
  })

  return story(data, 2024, '@studio', false)
}

test('the chart, label and print hold the same real month and count, including a single commit', async () => {
  for (const print of [false, true]) {
    const height = print ? 1350 : 1920
    const canvas = createCanvas(1080, height)
    const ctx = canvas.getContext('2d')
    const visible: string[] = []
    const capture = observeText(canvas, (text) => visible.push(text), print)

    for (let i = 0; i < 12; i++) {
      const count = [1, 57, 1954, 18432][i % 4]
      const data = season(i, count)
      const month = data.facts.find((f) => f.stat === 'month')!.line1
      const draw = tape(data)

      for (const frame of print ? [120] : [0, 54, 120]) {
        visible.length = 0
        ctx.reset()
        draw({
          ctx,
          width: 1080,
          height,
          frame,
          frames: 900,
          seconds: frame / 30,
          progress: frame / 899,
          fps: 30,
          trackText: capture.trackText,
          print,
          localFrame: frame,
          elapsed: frame / 30,
          duration: 121 / 30,
          t: frame / 120,
        })
        const marks = capture.finish()

        assert.equal([...marks].filter(([key, box]) => typeof key === 'symbol' && box).length, 2)
        assert.ok(visible.includes(month), month)
        assert.ok(visible.includes(count.toLocaleString('en-US')))
        assert.ok(visible.includes(count === 1 ? 'commit' : 'commits'))
        if (print) {
          assert.deepEqual(printProblems(marks, month), [])
        }
      }

      await new Promise<void>((resolve) => setImmediate(resolve))
    }
  }
})

test('the example has no invented month if the story is incomplete', () => {
  const data = season(0, 26)

  assert.throws(() => tape({ ...data, facts: [] }), /monthly/)

  for (const months of [[21, 11], Array<number>(12).fill(0)]) {
    assert.throws(() => tape({ ...data, stats: { ...data.stats, months } }), /monthly/)
  }
})
