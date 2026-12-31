import test from 'node:test'
import assert from 'node:assert/strict'
import { demo, monthlyTotals } from '../src/cards.ts'
import { directFilms, loadDirector, poster, story } from '../src/director.ts'
import type { Director, Surface } from '../src/director.ts'

const data = demo(2024)
const input = story(data, 2024, 'Test', true)

test('a director gets computed facts and aggregate series without template decisions or repository records', () => {
  const clean = story({ ...data, ...{ repository: 'secret' } }, 2024, 'Test', false)

  assert.equal('private' in clean.stats, false)
  assert.equal('personalPrivateRepos' in clean.stats, false)
  assert.equal('repository' in clean.stats, false)
  assert.equal(
    clean.facts.some((item) => item.stat === 'private'),
    false,
  )
  assert.equal(input.stats.private, data.private)
  assert.equal(input.stats.personalPrivateRepos, 5)
  assert.deepEqual(input.stats.months, monthlyTotals(data.days, 2024))
  assert.equal(
    input.facts.find((item) => item.stat === 'private')?.line1,
    data.private.toLocaleString('en-US') + ' commits',
  )
  assert.ok(input.facts.every((item) => !('motion' in item) && !('theme' in item)))
  assert.ok(Object.isFrozen(input.stats.days))
})

test('poster callbacks own every pixel and can leave the entire canvas transparent', async () => {
  const page = await poster(async ({ ctx, width, height }) => {
    assert.equal(width, 1080)
    assert.equal(height, 1350)
    await Promise.resolve()
    ctx.fillStyle = '#123abc'
    ctx.fillRect(0, 0, width, height)
  })
  const pixels = page.data()

  assert.equal(pixels.readUInt32BE(0), 0x123abcff)
  assert.equal(pixels.readUInt32BE(4 * (1080 * 675 + 540)), 0x123abcff)
  assert.equal(pixels.readUInt32BE(pixels.length - 4), 0x123abcff)
  const blank = await poster(() => {})

  assert.equal(blank.data().some(Boolean), false)
})

test('films need no cards or finale, allow independent posters and start each frame clean', async () => {
  const empty = (_surface: Surface) => {}

  const director: Director = async () => [
    {
      music: 'music/score.wav',
      posters: Array.from({ length: 10 }, () => empty),
      async frame({ ctx, width, height, frame, fps, frames, seconds, progress }) {
        assert.deepEqual([width, height, fps, frames], [1080, 1920, 30, 900])
        assert.equal(seconds, frame / 30)
        assert.equal(progress, frame / 899)
        if (!frame) {
          ctx.fillStyle = '#7744dd'
          ctx.fillRect(0, 0, width, height)
          ctx.save()
          ctx.translate(50, 60)
          ctx.beginPath()
          ctx.rect(0, 0, 1, 1)
          ctx.clip()

          return
        }

        await Promise.resolve()
        ctx.fillStyle = '#23cfdd'
        ctx.fillRect(width - 1, height - 1, 1, 1)
      },
    },
  ]
  const films = await directFilms(director, input)

  assert.equal(films.length, 1)
  assert.equal(films[0].music, 'music/score.wav')
  let count = 0

  for await (const card of films[0].posters) {
    assert.equal(card.height, 1350)
    count++
  }

  assert.equal(count, 10)
  let frame = 0

  for await (const pixels of films[0].frames) {
    if (frame++ === 0) {
      assert.equal(pixels.readUInt32BE(0), 0x7744ddff)
      assert.equal(pixels.readUInt32BE(pixels.length - 4), 0x7744ddff)
      continue
    }

    assert.equal(pixels.readUInt32BE(0), 0)
    assert.equal(pixels.readUInt32BE(pixels.length - 4), 0x23cfddff)
    break
  }

  assert.equal(frame, 2)
})

test('the example is an explicit module, and a broken director never falls back to stock art', async () => {
  const direct = await loadDirector('examples/director.ts')
  const films = await directFilms(direct, input)

  assert.equal(films.length, 2)
  await assert.rejects(loadDirector('examples/artwork.ts'), /default-export/)
  await assert.rejects(
    directFilms(() => [], input),
    /array of films/,
  )
  await assert.rejects(
    directFilms(() => JSON.parse('[{"frame":true}]'), input),
    /frame function/,
  )
  const [failed] = await directFilms(
    () => [
      {
        frame: async () => {
          throw new Error('Bad drawing')
        },
      },
    ],
    input,
  )

  await assert.rejects(async () => {
    for await (const pixels of failed.frames) {
      assert.fail('Unexpected frame of size ' + pixels.length)
    }
  }, /Bad drawing/)
})
