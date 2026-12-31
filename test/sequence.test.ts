import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { sequence, type Shot, type ShotFrame } from '../src/sequence.ts'
import { poster } from '../src/director.ts'

function shot(at: number, draw: Shot['draw'] = () => {}): Shot {
  return {
    at,
    product: 'Fern',
    layout: 'gutter',
    motion: 'fold',
    draw,
    poster({ ctx }) {
      ctx.fillStyle = '#ff0000'
      ctx.fillRect(0, 0, 1, 1)
    },
  }
}

const canvas = createCanvas(1080, 1920)

function tick(frame: number) {
  return {
    ctx: canvas.getContext('2d'),
    width: canvas.width,
    height: canvas.height,
    frame,
    frames: 900,
    seconds: frame / 30,
    fps: 30,
    progress: frame / 899,
    trackText: (_role: string, paint: () => void) => paint(),
  }
}

test('routes fractional cuts by frame, supports seeking and preserves both clocks and overlays', async () => {
  const result: number[][] = []
  const capture =
    (id: number) =>
    async ({ frame, seconds, t, elapsed, duration, localFrame, trackText }: ShotFrame) => {
      await Promise.resolve()
      trackText('headline', () => {
        result.push([id, frame, seconds, t, localFrame, elapsed, duration])
      })
    }

  const film = sequence({
    title: 'Nature',
    music: 'score.wav',
    opening: capture(-1),
    shots: [shot(1.02, capture(0)), { ...shot(10, capture(1)), product: undefined }],
    overlay: ({ frame }, index) => {
      result.push([frame, index])
    },
  })

  for (const f of [299, 30, 300, 31, 899, 0]) {
    await film.frame(tick(f))
  }

  assert.deepEqual(result, [
    [0, 299, 299 / 30, 1, 268, 268 / 30, 269 / 30],
    [299, 0],
    [-1, 30, 1, 1, 30, 1, 31 / 30],
    [30, -1],
    [1, 300, 10, 0, 0, 0, 20],
    [300, 1],
    [0, 31, 31 / 30, 0, 0, 0, 269 / 30],
    [31, 0],
    [1, 899, 899 / 30, 1, 599, 599 / 30, 20],
    [899, 1],
    [-1, 0, 0, 0, 0, 0, 31 / 30],
    [0, -1],
  ])
  assert.equal(film.music, 'score.wav')
  assert.equal(film.chapter?.title, 'Nature')
  assert.equal(film.chapter?.kind, 'stories')
  assert.deepEqual(film.chapter?.cues[0], {
    at: 1.02,
    layout: 'gutter',
    motion: 'fold',
    product: 'Fern',
  })
  assert.equal(film.posters?.length, 2)
  const card = await poster(film.posters![0])

  assert.deepEqual([...card.getContext('2d').getImageData(0, 0, 1, 1).data], [255, 0, 0, 255])
})

test('starts immediately without an opener, including one-frame cues', async () => {
  let time = -1
  const film = sequence({
    title: 'Year',
    kind: 'stats',
    shots: [
      shot(0, (f) => {
        time = f.t
      }),
      shot(0.01),
    ],
  })

  await film.frame(tick(0))
  assert.equal(time, 0)
  assert.equal(film.chapter?.kind, 'stats')
})

test('a responsive poster uses the live shot clock and paints its overlay on fresh 4:5 stock', async () => {
  const calls: unknown[] = []
  const paint: Shot['draw'] = async (f) => {
    await Promise.resolve()
    f.trackText('headline', () => {
      calls.push([f.frame, f.localFrame, f.duration, f.t, f.print, f.width, f.height])
      f.ctx.fillStyle = '#840100'
      f.ctx.fillRect(f.width - 3, f.height - 2, 3, 2)
    })
  }

  const film = sequence({
    title: 'Prints',
    opening: () => assert.fail('poster fell through to the opening'),
    shots: [
      { ...shot(1.02, paint), poster: { t: 1 } },
      { ...shot(8.3, paint), poster: { t: 0.5 } },
      { ...shot(8.31, paint), poster: { t: 0 } },
      shot(20),
    ],
    overlay({ ctx, height, print, frame, progress, seconds }, i) {
      assert.equal(progress, frame / 899)
      assert.equal(seconds, frame / 30)
      calls.push(['overlay', print, i])
      ctx.fillStyle = '#fe8400'
      ctx.fillRect(1079, height - 1, 1, 1)
    },
  })

  await film.frame(tick(248))
  const last = await poster(film.posters![0])
  const pixels = last.getContext('2d').getImageData(1078, 1349, 2, 1).data

  assert.deepEqual([...pixels], [132, 1, 0, 255, 254, 132, 0, 255])
  await poster(film.posters![2])
  await poster(film.posters![1])
  await poster(film.posters![3])
  assert.deepEqual(calls, [
    [248, 217, 218 / 30, 1, false, 1080, 1920],
    ['overlay', false, 0],
    [248, 217, 218 / 30, 1, true, 1080, 1350],
    ['overlay', true, 0],
    [250, 0, 350 / 30, 0, true, 1080, 1350],
    ['overlay', true, 2],
    [249, 0, 1 / 30, 0, true, 1080, 1350],
    ['overlay', true, 1],
  ])
})

test('selects the nearest real pose and rejects missing or out-of-range poster times', async () => {
  const replay = (t: number) =>
    sequence({
      title: 'Prints',
      shots: [
        {
          ...shot(0, ({ localFrame, t }) => {
            assert.equal(localFrame, 450)
            assert.equal(t, 450 / 899)
          }),
          poster: { t },
        },
      ],
    })

  await poster(replay(0.5).posters![0])

  for (const t of [NaN, Infinity, -0.01, 1.01, undefined as unknown as number]) {
    assert.throws(() => replay(t), /Shot 1.*poster/)
  }
})

test('requires a painted opening and rejects empty, collapsed or out-of-range shots', () => {
  const title = 'Nature'

  for (const list of [[], [0, 0.01, 0.03], [NaN], [30], [15, 11], [-1], [-0.01], [0, 29.99]]) {
    assert.throws(() => sequence({ title, shots: list.map((at) => shot(at)) }), /Cue times/)
  }

  assert.throws(() => sequence({ title, shots: [shot(2)] }), /opening/)
  assert.throws(() => sequence({ title, shots: [shot(0)], opening: () => {} }), /opening/)
})
