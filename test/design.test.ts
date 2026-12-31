import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { cards, demo, monthlyTotals } from '../src/cards.ts'
import { scene } from '../src/studio.ts'
import { checkDesign, loadArtwork } from '../src/artwork.ts'
import { contrast, themes, resolveTheme, themeNames } from '../src/themes.ts'
import type { Artwork } from '../src/types.ts'

const copy = { title: 'Home', line1: 'Small radio', line2: 'Built from paper' }
const data = demo(2024)

test('automatic colors are distinct, deterministic and readable', () => {
  assert.ok(themeNames.length >= 24)
  assert.equal(
    new Set(themeNames.map((_, i) => resolveTheme('auto', i).paper)).size,
    themeNames.length,
  )

  for (const [i, name] of themeNames.entries()) {
    assert.equal(resolveTheme('auto', i + themeNames.length), themes[name])

    for (let j = 0; j < 4; j++) {
      const { ink, paper } = resolveTheme(name, j)

      assert.ok(contrast(ink, paper) >= 4.5, name)
    }
  }

  assert.equal(resolveTheme(['canopy', 'roast'], 3), themes.roast)
  assert.equal(resolveTheme('mint', 1).paper, themes.mint.ink)
})

test('custom palettes reject incomplete and low contrast colors', () => {
  assert.deepEqual(resolveTheme({ ...themes.canopy }), themes.canopy)
  assert.throws(() => resolveTheme([]), /at least one/)
  assert.throws(() => resolveTheme({ ...themes.mint, primary: 'red' }), /#RRGGBB/)
  assert.throws(() => resolveTheme({ ...themes.mint, ink: themes.mint.paper }), /contrast/)
  assert.throws(() => checkDesign(JSON.parse('{"theme":"toString"}'), {}), /Unknown theme/)
})

test('a card can replace the reel theme and draw its own original poster and video', async () => {
  const seen: number[] = []
  const art: Artwork = {
    test({ ctx, t, colors, days, months }) {
      assert.deepEqual(colors, themes.orchid)
      assert.deepEqual(days, data.days)
      assert.deepEqual(months, monthlyTotals(data.days, 2024))
      seen.push(t)
      ctx.fillStyle = colors.secondary
      ctx.fillRect(-10, -10, 20, 20)
    },
  }
  const item = await scene(
    { ...copy, art: 'test', theme: 'orchid' },
    0,
    1,
    'Demo',
    2024,
    data.days,
    art,
    themes.jungle,
  )
  const canvas = createCanvas(1080, 1920)
  const c = canvas.getContext('2d')

  item.paint(c, 0.45, 2, 1)
  assert.deepEqual(seen, [0.36, 0.45])
  assert.deepEqual(
    c.getImageData(540, 966, 1, 1).data,
    item.poster.getContext('2d').getImageData(540, 681, 1, 1).data,
  )
  assert.equal(item.bg, themes.orchid.paper)
})

test('custom art is opt-in and does not fall back silently', async () => {
  assert.deepEqual(await loadArtwork(), {})
  assert.throws(() => checkDesign({ art: 'toString' }, {}), /Unknown art/)
  assert.throws(() => checkDesign({ art: 'radio' }, {}), /--artwork/)
  const demoArt = await loadArtwork('examples/artwork.ts')

  assert.throws(() => checkDesign({ art: 'radio', motion: 'wave' }, demoArt), /either/)
  await assert.rejects(loadArtwork('src/themes.ts'), /default map/)

  for (const art of Object.keys(demoArt)) {
    const item = await scene({ ...copy, art }, 0, 1, 'Demo', 2024, data.days, demoArt)
    const canvas = createCanvas(1080, 1350)
    const c = canvas.getContext('2d')
    const sample = (t: number) => {
      item.paint(c, t, 2, 1)

      return c.getImageData(128, 380, 824, 582).data
    }

    const first = sample(0.15)

    assert.ok(
      sample(0.62).some((v, i) => first[i] !== v),
      art,
    )
    assert.deepEqual(sample(0.15), first)
  }
})

test('stats artwork overrides retain the computed numbers and respect optional cards', () => {
  const card = cards(data, 2024, true, { private: { art: 'vault', theme: 'carbon' } }).at(-1)

  assert.equal(card?.theme, 'carbon')
  assert.equal(card?.motion, undefined)
  assert.equal(card?.art, 'vault')
  assert.equal(card?.line1, cards(data, 2024, true).at(-1)?.line1)
  assert.ok(
    cards(data, 2024, false, { private: { art: 'vault' } }).every((item) => item.art !== 'vault'),
  )
  const days = Array<number>(61).fill(1)

  assert.deepEqual(monthlyTotals(days, 2024).slice(0, 3), [31, 29, 1])
  assert.deepEqual(monthlyTotals(days, 2025).slice(0, 3), [31, 28, 2])
})
