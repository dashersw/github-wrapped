import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { selectMedia, collectMedia, makeContact } from '../src/contact.ts'

const project = 'https://github.com/studio/press'
const base = 'https://raw.githubusercontent.com/studio/press/' + 'c'.repeat(40) + '/'
const clip = 'https://github.com/user-attachments/assets/01234567-aaaa-bbbb-cccc-0123456789ab'
const lead = (...media: string[]) => ({ repository: project, latestAuthorExample: {}, media })
const shot = base + 'inlay/Caf%C3%A9%20cover.png'
const source = readFileSync('docs/themes.png')

test('a contact sheet favors motion and rotates between active original works', () => {
  const first = lead(shot, base + 'demo.MOV', shot, base + 'two.mp4')
  const other = { ...lead(clip), repository: project + '2' }
  const rows = [
    first,
    other,
    { ...lead(base + 'a.jpg'), fork: true },
    { repository: project, media: [base + 'b.jpg'] },
  ]

  assert.deepEqual(
    selectMedia(rows).map((c) => c.source),
    [base + 'demo.MOV', clip, base + 'two.mp4', shot],
  )
  assert.deepEqual(
    selectMedia(rows, 2).map((c) => c.source),
    [base + 'demo.MOV', clip],
  )
  assert.deepEqual(selectMedia([lead(clip), lead(clip)]), [{ repository: project, source: clip }])

  for (const n of [0, 4.2, 97, NaN]) {
    assert.throws(() => selectMedia(rows, n), /limit/)
  }
})

test('inventory links stay inside the named public revision or the asset service', () => {
  const bad = [
    '//x.png',
    '../x.png',
    './x.png',
    '%2E%2e/x.png',
    '%5Cdir.png',
    'a%2fb.png',
    'dir%00.jpg',
    't?secret.png',
    'u%23.jpg',
    'file:logo.png',
    'u%.gif',
    'readme.md',
    'a.svg',
  ]
  const rows = selectMedia([
    lead(
      ...bad.map((x) => base + x),
      clip + '?sig=test',
      base.replace('c'.repeat(40), 'HEAD') + 'x.mp4',
      shot.replace('/studio/', '/other/'),
      shot.replace('https://', 'https://user@'),
      shot.replace('githubusercontent.com', 'githubusercontent.com.example'),
    ),
    { ...lead(clip), repository: project + '.invalid/' },
    { ...lead(clip), repository: 'https://github.com/studio/..' },
  ])

  assert.deepEqual(rows, [])
})

test('downloads are anonymous, preserve bytes and never save the temporary location', async () => {
  const location =
    'https://github-production-user-asset-0011aa.s3.amazonaws.com/asset?temporary=example'
  const calls: string[] = []
  const request: typeof fetch = async (url, options) => {
    calls.push(String(url))
    assert.equal(options?.credentials, 'omit')
    assert.equal(options?.redirect, 'manual')
    assert.equal(options?.referrerPolicy, 'no-referrer')
    assert.equal(options?.headers, undefined)

    return String(url) === clip
      ? Response.redirect(location, 302)
      : new Response(new Uint8Array(source))
  }

  const items = []

  for await (const file of collectMedia([lead(clip, shot)], 2, request)) {
    items.push(file.item)
    assert.ok(file.bytes.equals(source))
  }

  assert.ok(calls.includes(location))
  assert.deepEqual(items, [
    { repository: project, source: clip, file: '001.png' },
    { repository: project, source: shot, file: '002.png' },
  ])
})

test('untrusted redirects, wrong formats, oversize files and missing assets are skipped', async () => {
  for (const next of [
    'http://github-production-user-asset-01.s3.amazonaws.com/file',
    'https://example.org',
    'https://github-production-user-asset-aa.s3.amazonaws.com.invalid',
    'https://user@github-production-user-asset-aa.s3.amazonaws.com/',
    'https://github-production-user-asset-aa.s3.amazonaws.com:222/',
  ]) {
    let calls = 0
    const request: typeof fetch = async (url) => {
      calls++
      if (String(url) === clip || String(url) === shot) {
        return Response.redirect(next, 302)
      }

      if (String(url).endsWith('bad.jpg')) {
        return new Response('<html>')
      }

      if (String(url).endsWith('big.png')) {
        return new Response('png', { headers: { 'content-length': String(34 * 1024 * 1024) } })
      }

      return new Response(null, { status: 404 })
    }

    const items = []

    for await (const file of collectMedia(
      [lead(clip, shot, base + 'bad.jpg', base + 'big.png', base + 'missing.png')],
      8,
      request,
    )) {
      items.push(file)
    }

    assert.equal(calls, 5)
    assert.equal(items.length, 0)
  }
})

test('empty inventories and existing directories stop before any downloads', async () => {
  let calls = 0
  const fetcher: typeof fetch = async () => {
    calls++

    return new Response('')
  }

  await assert.rejects(makeContact([], '.', 36, fetcher), /No matching/)
  await assert.rejects(makeContact([lead(shot)], '.', 36, fetcher), /EEXIST/)
  assert.equal(calls, 0)
})
