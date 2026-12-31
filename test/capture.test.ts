import assert from 'node:assert/strict'
import test from 'node:test'
import { captureOptions, featureFiles } from '../src/capture.ts'

const site = 'https://example.org/studio'
const out = ['--out', 'feature.png']

test('the public screen command accepts a page or a single CSS crop at a different width', () => {
  const full = captureOptions([site, ...out])
  const part = captureOptions([site, ...out, '--selector', 'main > article', '--width', '430'])

  assert.equal(full.url.href, site)
  assert.equal(full.width, 1280)
  assert.equal(full.selector, undefined)
  assert.equal(part.width, 430)
  assert.equal(part.selector, 'main > article')
  assert.equal(part.out, 'feature.png')
})

test('a feature crop takes a literal heading, separate from a CSS selector', () => {
  const flag = ['--heading', '  Ideas & drafts  ']
  const part = captureOptions([site, ...out, ...flag])

  assert.equal(part.heading, 'Ideas & drafts')
  assert.equal(part.selector, undefined)
  assert.throws(() => captureOptions([site, ...out, ...flag, '--selector', 'main']), /either/)

  for (const option of ['--heading', '--selector']) {
    assert.throws(() => captureOptions([site, ...out, option, ' ']), /nonempty/)
  }
})

test('a contact sheet and its numbered crops use a single safe prefix', () => {
  const flag = [site, ...out, '--features']

  assert.equal(captureOptions(flag).features, true)
  assert.equal(captureOptions([site, ...out]).features, false)
  assert.throws(() => captureOptions([...flag, '--heading', 'Editor']), /either/)
  assert.throws(() => captureOptions([...flag, '--selector', 'main']), /either/)
  assert.deepEqual(featureFiles('app.PNG', 2), ['app-01.png', 'app-02.png'])
  assert.equal(featureFiles('card.preview.png', 12)[11], 'card.preview-12.png')
})

test('the screen command rejects local files, account links, malformed sizes and unsafe outputs', () => {
  for (const url of [
    'file:///local',
    'http://example.org/',
    'https://user:pass@example.org/',
    'https://localhost/',
    'https://127.0.0.1/',
    'https://[::1]/',
    'https://example.internal/',
    'https://example.org/?token=test',
    'https://example.org/#private',
    'data:text/html,test',
  ]) {
    assert.throws(() => captureOptions([url, ...out]), /public HTTPS/)
  }

  for (const width of ['200', '1910.5', '4000', 'NaN']) {
    assert.throws(() => captureOptions([site, ...out, '--width', width]), /viewport/)
  }

  assert.throws(() => captureOptions([site]), /new PNG/)
  assert.throws(() => captureOptions([site, '--out', 'image.gif']), /new PNG/)
  assert.throws(() => captureOptions([site, '--out', 'docs/themes.png']), /new PNG/)
  assert.throws(() => captureOptions([site, site, ...out]), /public HTTPS/)
})
