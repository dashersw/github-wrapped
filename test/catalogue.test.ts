import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalogue } from '../src/catalogue.ts'

const page = 'https://store.example/posts/'

test('separates publication, revision and visible dates from unrelated markup and linked posts', () => {
  const data = catalogue(
    page,
    '<!-- built on 2027-01-03 --><meta property="article:modified_time" content="2026-12-10">' +
      '<meta property="article:published_time" content="2026-08-04T00:30:00+09:00">' +
      '<meta property="article:published_time" content="2026-02-31">' +
      '<script>const next="2031-02-03"</script><main>' +
      '<time datetime="2026-08-04"></time><time datetime="2026-08-04"></time>' +
      '<article><a href="/related"><time datetime="2026-10-25"></time>Related</a></article>' +
      '<article><time datetime="2026-07-32"></time><h2>Bad date</h2></article></main>',
  )

  assert.deepEqual(data.dates, {
    published: ['2026-08-04'],
    updated: ['2026-12-10'],
    unlinked: ['2026-08-04'],
  })
  assert.deepEqual(data.entries, [
    { title: 'Related', url: 'https://store.example/related', date: '2026-10-25' },
    { title: 'Bad date' },
  ])
})

test('finds artwork outside main and keeps a clean description without fetching or duplicating assets', () => {
  const data = catalogue(
    page,
    '<meta property="og:image" content="/cover.jpg?tracking=1">' +
      '<meta property="og:image" content="file:///not-public">' +
      '<header><img src="/mark.svg" alt="Logo"></header><main>' +
      '<img src="/cover.jpg" alt="  Full  &amp;   wide\n "><img src="/cover.jpg?x=3">' +
      '<img src="https://u:pass@store.example/secret"><img src="data:image/png,123">' +
      '<img hidden src="omit.png"><video src="sample.mp4" poster="first.png"></video></main>',
  )

  assert.deepEqual(data.images, [
    { url: 'https://store.example/cover.jpg', alt: 'Full & wide' },
    { url: 'https://store.example/mark.svg', alt: 'Logo' },
    { url: page + 'first.png' },
  ])
  assert.deepEqual(data.media, [page + 'sample.mp4'])
})

test('preserves styling within a name and trims tracking from links', () => {
  const data = catalogue(
    page,
    '<h2><a href="/press/#tracking=123">Word<b>mark</b><br>Studio</a></h2>',
  )

  assert.deepEqual(data.entries, [
    { title: 'Wordmark Studio', url: 'https://store.example/press/' },
  ])
})

test('collects independent publisher stories, product names and dated archive links', () => {
  const listing = catalogue(
    page,
    '<nav><a href="/">Navigation</a></nav><main>' +
      '<article><h2>Fleur &amp; <em>Café</em></h2><a href="https://fleur.example">Visit</a></article>' +
      '<article><time datetime="2026-03-19T13:00:00Z">March</time><h2><a href="introducing">Introducing Fleur</a></h2></article>' +
      '<a href="/sdk"><h3>Fleur SDK</h3><span>Release notes</span></a>' +
      '<a href="./page/2/">Older posts</a></main>',
  )

  assert.deepEqual(listing.entries, [
    { title: 'Fleur & Café', url: 'https://fleur.example/' },
    { title: 'Visit', url: 'https://fleur.example/' },
    { title: 'Introducing Fleur', url: page + 'introducing', date: '2026-03-19' },
    { title: 'Fleur SDK', url: 'https://store.example/sdk' },
    { title: 'Older posts', url: page + 'page/2/' },
  ])
})

test('keeps normalized links inert, ignores tracking parameters and never guesses between dates or links', () => {
  const listing = catalogue(
    page + '?a=1',
    '<base href="https://unrelated.example">' +
      '<article><time datetime="2025-01-01"></time><time datetime="2026-03-30"></time>' +
      '<h2>A small studio</h2><a href="/a?q=1">One</a><a href="/a?q=2">One</a><a href="/b">Two</a></article>' +
      '<template><h1>Hidden</h1></template><aside hidden><h3>Hidden</h3></aside>' +
      '<script>throw new Error("Script ran")</script>' +
      '<a href="javascript:void(0)">Script</a><a href="file:///not-public">Local</a>' +
      '<a href="https://u:pass@store.example/other">Credentials</a>',
  )

  assert.equal(listing.page, page)
  assert.deepEqual(listing.entries, [
    { title: 'A small studio' },
    { title: 'One', url: 'https://store.example/a' },
    { title: 'Two', url: 'https://store.example/b' },
  ])
  assert.throws(() => catalogue('file:///not-public', '<h1>Title</h1>'), /public page/)
  assert.throws(() => catalogue(page, ''), /public page/)
})

test('finds embedded clips independently of poster images and ignores unrelated source tags', () => {
  const result = catalogue(
    page,
    '<video src="v.webm" poster="first.png"><source src="one.mp4?ab=1"></video>' +
      '<video><source src="one.mp4"></video><img src="/example.GIF">' +
      '<picture><source src="unused.png"></picture><img src="still.jpg"><audio src="unused.mp3"></audio>',
  )

  assert.deepEqual(result.media, [
    page + 'v.webm',
    page + 'one.mp4',
    'https://store.example/example.GIF',
  ])
  assert.deepEqual(result.entries, [])
})
