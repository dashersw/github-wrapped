import test from 'node:test'
import assert from 'node:assert/strict'
import { storefront } from '../src/storefront.ts'

const original = {
  wrapperType: 'software',
  artistId: 11,
  trackId: 22,
  trackName: 'One',
  releaseDate: '2024-01-01T04:30:00Z',
  currentVersionReleaseDate: '2026-03-16T08:30:00Z',
  screenshotUrls: ['artwork'],
  ipadScreenshotUrls: ['another'],
}

test('one verified public app leads to sibling products across storefronts without following the input URL', async () => {
  const urls: URL[] = []
  const result = await storefront(
    'https://apps.apple.com/de/app/product/id22?token=omit-this#note',
    async (url) => {
      urls.push(url)
      const kind = url.searchParams.get('entity')

      if (!kind) {
        return [original]
      }

      return [
        { wrapperType: 'artist', artistId: 11 },
        { ...original, artistId: 999, trackId: 44, trackName: 'unrelated' },
        original,
        ...(kind === 'macSoftware' ? [{ ...original, trackId: 33, trackName: 'Two' }] : []),
      ]
    },
  )

  assert.equal(result.publisher, 'https://apps.apple.com/de/developer/id11')
  assert.equal(result.limitReached, false)
  assert.deepEqual(
    result.apps.map((x) => x.title),
    ['One', 'Two'],
  )
  assert.equal(result.apps[0].screenshots, 2)
  assert.equal(result.apps[0].firstRelease, original.releaseDate)
  assert.equal(result.apps[0].latestVersion, original.currentVersionReleaseDate)
  assert.doesNotMatch(JSON.stringify(result), /artwork|unrelated|omit-this/)
  assert.deepEqual(
    urls.map((url) => url.searchParams.get('id')),
    ['22', '11', '11'],
  )

  for (const url of urls) {
    assert.equal(url.origin, 'https://itunes.apple.com')
    assert.equal(url.pathname, '/lookup')
    assert.equal(url.searchParams.get('country'), 'de')
    assert.ok(!url.searchParams.has('token'))
  }
})

test('developer listings report truncation and missing or unverifiable data', async () => {
  const publisher = 'https://apps.apple.com/us/developer/id11'
  const result = await storefront(publisher, async () =>
    Array.from({ length: 200 }, (_, i) => ({ ...original, trackId: 100 + i })),
  )

  assert.equal(result.apps.length, 200)
  assert.equal(result.limitReached, true)
  await assert.rejects(
    storefront(publisher, async () => []),
    /No apps/,
  )
  await assert.rejects(
    storefront('https://apps.apple.com/de/app/id44', async () => [original]),
    /verify/,
  )
})

test('storefront refuses unrelated or malformed links before any request', async () => {
  for (const bad of [
    'https://apps.apple.com.bad.example/us/app/id22',
    'https://dev:pass@apps.apple.com/us/app/id22',
    'http://apps.apple.com/us/app/id22',
    'https://apps.apple.com/us/music/id22',
    '/app/id22',
  ]) {
    await assert.rejects(
      storefront(bad, async () => assert.fail('unexpected request')),
      /public apps.apple.com/,
    )
  }
})
