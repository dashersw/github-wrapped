import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { demo } from '../src/cards.ts'
import { directFilms, story, type Film } from '../src/director.ts'
import {
  cellHeight,
  cellWidth,
  openingStrip,
  openings,
  overview,
  prints,
  samples,
  studyCraft,
  writeStoryboards,
} from '../src/storyboard.ts'

function sheet(reel: number, rows: number) {
  const page = createCanvas(cellWidth * samples.length, cellHeight * rows)
  const ctx = page.getContext('2d')

  for (let cue = 0; cue < rows; cue++) {
    for (let i = 0; i < samples.length; i++) {
      ctx.fillStyle = `rgb(${reel},${cue},${i})`
      ctx.fillRect(cellWidth * i, cellHeight * cue, cellWidth, cellHeight)
    }
  }

  return page
}

function read(page: Canvas, col: number, row: number) {
  return [
    ...page.getContext('2d').getImageData(64 + col * cellWidth + 30, row * cellHeight + 100, 1, 1)
      .data,
  ]
}

test('the two walls compare identical shots in order, wrapping long volumes and paging without dropping a cue', () => {
  const sheets = Array.from({ length: 8 }, (_, i) => sheet(i + 1, i === 0 ? 10 : 2))
  const pages = [...overview(sheets)]

  assert.deepEqual(
    pages.map((p) => p.name),
    ['start-01.jpg', 'landing-01.jpg', 'start-02.jpg', 'landing-02.jpg'],
  )

  for (const [i, col] of [0, 3].entries()) {
    const first = pages[i].wall
    const second = pages[i + 2].wall

    assert.equal(first.height, 8 * cellHeight)
    assert.equal(second.height, cellHeight)
    assert.equal(second.width, 64 + 2 * cellWidth)
    assert.deepEqual(read(first, 0, 0), [1, 0, col, 255])
    assert.deepEqual(read(first, 8, 0), [1, 8, col, 255])
    assert.deepEqual(read(first, 0, 1), [1, 9, col, 255])
    assert.deepEqual(read(first, 1, 7), [7, 1, col, 255])
    assert.deepEqual(read(second, 1, 0), [8, 1, col, 255])
  }
})

test('the comparison board shows every crossing in order, chooses a sparse shot and includes the finale', async () => {
  const page = sheet(10, 4)
  const ctx = page.getContext('2d')
  const base = { x: 540, y: 210, width: 720, height: 110 }
  const crossing = { readings: [400, 900, 1340, 1470, 1520].map((y) => [base, { ...base, y }]) }
  const plain = { readings: samples.map(() => [base, { ...base, y: 1670 }]) }

  // The drawing at the center appears in all rows except the last.
  ctx.fillStyle = '#ffae22'

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < samples.length; col++) {
      ctx.fillRect(col * cellWidth + 18, row * cellHeight + 102, 110, 56)
    }
  }

  const before = page.toBuffer('image/png')
  const pages = []

  for await (const board of studyCraft(
    [page, page, page, page],
    [[crossing, crossing, plain], [plain, plain, plain], [crossing, crossing, plain], []],
  )) {
    pages.push(board)
  }

  assert.deepEqual(
    pages.map((p) => p.name),
    ['craft-01.jpg', 'craft-02.jpg'],
  )
  assert.deepEqual(
    pages.flatMap(({ panel }) => panel.map((s) => [s.reel, s.cue, s.sweep?.closest])),
    [
      [1, 1, 1],
      [1, 2, 1],
      [2, 3, undefined],
      [3, 1, 1],
      [3, 2, 1],
      [4, 0, undefined],
    ],
  )

  const output = pages[0].wall.getContext('2d')
  const read = (x: number, y: number) => [...output.getImageData(x, y, 1, 1).data]

  assert.deepEqual(read(45, 133), [10, 1, 0, 255])
  assert.deepEqual(read(45 + cellWidth, 133), [10, 1, 1, 255])
  assert.deepEqual(read(45 + 2 * cellWidth, 133), [10, 1, 4, 255])
  assert.ok(read(522, 145)[0] > 45)
  assert.deepEqual(page.toBuffer('image/png'), before)
  assert.equal((await studyCraft([], []).next()).done, true)
})

test('draft review samples the actual opener and each cue without running the full film or reading music', async () => {
  const seen: number[] = []
  const film: Film = {
    chapter: {
      title: 'Launch',
      kind: 'stories',
      cues: [{ at: 2.31, layout: 'spread', motion: 'fold' }],
    },
    music: 'unrecorded.wav',
    posters: [
      () => {
        throw new Error('Unexpected poster')
      },
    ],
    frame: ({ frame }) => {
      seen.push(frame)
    },
  }
  const [first, finale] = await directFilms(
    () => [
      film,
      {
        ...film,
        chapter: {
          title: 'Close',
          kind: 'stats',
          cues: [{ at: 0, layout: 'bar', motion: 'grow' }],
        },
      },
    ],
    story(demo(2026), 2026, 'Demo', false),
    new Map(),
  )
  const start = Math.ceil(2.31 * 30)
  const frames = (a: number, b: number) => samples.map((t) => a + Math.floor(t * (b - a)))

  assert.equal((await first.review!()).height, cellHeight * 2)
  assert.deepEqual(seen, [...frames(0, start), ...frames(start, 900)])
  seen.length = 0
  assert.equal((await finale.review!()).height, cellHeight)
  assert.deepEqual(seen, frames(0, 900))
  seen.length = 0
  await first.reviewOpening!()
  assert.deepEqual(seen, [0, start - 1, start, start + 15])
  assert.equal(finale.reviewOpening, undefined)
  await assert.rejects(writeStoryboards([{}], '.'), /series director/)
})

test('opening comparisons use the exact cut, stop before a fast next shot and paginate', async () => {
  const film = (id: number) => ({
    reviewOpening: () =>
      openingStrip(24, 30, async (canvas, frame) => {
        const ctx = canvas.getContext('2d')

        ctx.fillStyle = `rgb(${id},${frame},14)`
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }),
  })
  const pages: { name: string; wall: Canvas }[] = []

  for await (const page of openings([film(1), {}, film(3), film(4), film(5), film(6)])) {
    pages.push(page)
  }

  assert.deepEqual(
    pages.map(({ name }) => name),
    ['openings-01.jpg', 'openings-02.jpg'],
  )
  const read = (page: number, row: number, col: number) => [
    ...pages[page].wall.getContext('2d').getImageData(168 + col * 204, 232 + row * 360, 1, 1).data,
  ]

  for (const [col, frame] of [0, 23, 24, 29].entries()) {
    assert.deepEqual(read(0, 0, col), [1, frame, 14, 255])
    assert.deepEqual(read(0, 1, col), [3, frame, 14, 255])
    assert.deepEqual(read(1, 0, col), [6, frame, 14, 255])
  }

  assert.equal((await openings([{}]).next()).done, true)
})

test('print review wraps long rows, preserves the volume order and omits empty pages', async () => {
  const outputs = Array.from({ length: 8 }, (_, reel) => ({
    async *reviewPrints() {
      const card = createCanvas(176, 220)
      const ctx = card.getContext('2d')

      for (let i = 0; i < (reel === 0 ? 10 : 2); i++) {
        ctx.fillStyle = `rgb(${reel},${i},90)`
        ctx.fillRect(0, 0, 176, 220)
        yield card
      }
    },
  }))
  const pages: { name: string; wall: Canvas }[] = []

  for await (const page of prints([{}, ...outputs, {}])) {
    pages.push(page)
  }

  const color = (page: number, row: number, col: number) => [
    ...pages[page].wall.getContext('2d').getImageData(76 + col * 180, row * 224 + 10, 1, 1).data,
  ]

  assert.deepEqual(
    pages.map(({ name }) => name),
    ['print-01.jpg', 'print-02.jpg'],
  )
  assert.deepEqual(color(0, 0, 8), [0, 8, 90, 255])
  assert.deepEqual(color(0, 1, 0), [0, 9, 90, 255])
  assert.deepEqual(color(0, 7, 1), [6, 1, 90, 255])
  assert.deepEqual(color(1, 0, 1), [7, 1, 90, 255])
  assert.equal(pages[1].wall.height, 224)
  assert.equal(pages[1].wall.width, 424)
  assert.equal((await prints([{}]).next()).done, true)
})

test('a print preview draws the actual 4:5 design without consuming a single export', async () => {
  const seen: number[][] = []
  const film: Film = {
    chapter: {
      title: 'Side one',
      kind: 'stories',
      cues: [{ at: 0, layout: 'cover', motion: 'press' }],
    },
    frame: () => {
      throw new Error('Unexpected video frame')
    },
    posters: [
      ({ ctx, width, height }) => {
        seen.push([width, height])
        ctx.fillStyle = '#dabb22'
        ctx.fillRect(0, 0, width, height)
      },
    ],
  }
  const outputs = await directFilms(
    () => [film, { ...film, chapter: { ...film.chapter!, title: 'Numbers', kind: 'stats' } }],
    story(demo(2026), 2026, 'Example', false),
    new Map(),
  )

  for await (const { wall } of prints(outputs)) {
    assert.deepEqual(
      [...wall.getContext('2d').getImageData(200, 191, 1, 1).data],
      [218, 187, 34, 255],
    )
  }

  assert.deepEqual(seen, [
    [1080, 1350],
    [1080, 1350],
  ])

  for (const film of outputs) {
    for await (const poster of film.posters) {
      assert.equal(poster.height, 1350)
    }
  }

  assert.equal(seen.length, 4)
})

test('a malformed preview identifies the actual reel, cue and sampled frame', async () => {
  const film: Film = {
    chapter: { title: 'Debut', kind: 'stories', cues: [{ at: 2, layout: 'page', motion: 'lift' }] },
    posters: [() => {}],
    frame: ({ ctx, frame }) => {
      if (frame >= 60) {
        ctx.fillText('Debut', NaN, 540)
      }
    },
  }
  const [first] = await directFilms(
    () => [film, { ...film, chapter: { title: 'Count', kind: 'stats', cues: film.chapter!.cues } }],
    story(demo(2026), 2026, 'Example', false),
    new Map(),
  )

  await assert.rejects(first.review!([]), /Reel 1 cue 1 at frame 110.*Invalid text geometry/)
})
