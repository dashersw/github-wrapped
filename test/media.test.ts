import assert from 'node:assert/strict'
import test from 'node:test'
import { mediaLinks } from '../src/media.ts'

const repository = 'https://github.com/dev/paper'
const oid = '9'.repeat(40)
const base = 'https://raw.githubusercontent.com/dev/paper/' + oid + '/'
const video = 'https://github.com/user-attachments/assets/01234567-aaaa-bbbb-cccc-0123456789ab'

test('collects deduplicated local artwork, demos and attachments, pinned to a single public revision', () => {
  const text = [
    '![menu](./docs/screenshots/First%20view.png?raw=1)',
    '<img src="/docs/screenshots/First view.png">',
    '<video poster="poster.webp" src="clip.mp4"></video>',
    video,
    '[clip](' + video + ')',
    '<source src="assets/spark.GIF">',
  ].join('\n')
  const rows = mediaLinks(repository, oid, text, {
    examplesInDocs: {
      entries: [
        { type: 'blob', name: 'First view.png' },
        { type: 'blob', name: 'End.jpeg' },
      ],
    },
    docAssets: {
      entries: [
        { name: 'Ångström.mov', type: 'blob' },
        { name: 'nested.png', type: 'tree' },
      ],
    },
    docImages: null,
  })

  assert.deepEqual(rows, [
    base + 'docs/screenshots/First%20view.png',
    base + 'poster.webp',
    base + 'clip.mp4',
    video,
    base + 'assets/spark.GIF',
    base + 'docs/screenshots/End.jpeg',
    base + 'docs/assets/%C3%85ngstr%C3%B6m.mov',
  ])
})

test('drops unsupported paths, code, comments, remote hosts, credentials and malformed escapes', () => {
  const examples = [
    'https://bad.example/x.jpg',
    '//other.example/logo.png',
    '../outside.webp',
    '%2e%2E/file.jpg',
    'a/../b.webp',
    'file:///file.png',
    'data:image/png;base64,xxx',
    'not.svg',
    'bad%8J.jpg',
    'a\\\\x.jpg',
    'https://user:pass@example.org/h.png',
  ]
  const text =
    examples.map((s) => '![](' + s + ')').join('\n') +
    '\n<!-- ![](hidden.gif) -->\n~~~html\n<img src="skip.mov">\n~~~\n'

  assert.deepEqual(
    mediaLinks(repository, oid, text, {
      docs: { entries: [{ type: 'blob', name: 'foo/private.png' }] },
    }),
    [],
  )
  assert.deepEqual(
    mediaLinks(repository, oid, 'Try \x60<video src="sample.mp4">\x60. \n~~~\n![](hidden.png)', {}),
    [],
  )
  assert.deepEqual(mediaLinks(repository, 'main', '![](test.png)', {}), [])
  assert.deepEqual(mediaLinks(repository + '?key=x', oid, video, {}), [])
  assert.deepEqual(mediaLinks('https://github.com.evil.example/a/b', oid, video, {}), [])
})

test('a gallery cannot drown out the README clips in the inventory', () => {
  const entries = Array.from({ length: 200 }, (_, i) => ({ name: i + '.png', type: 'blob' }))
  const rows = mediaLinks(repository, oid, video, { screenshots: { entries } })

  assert.equal(rows[0], video)
  assert.equal(rows.length, 48)
  assert.deepEqual(mediaLinks(repository, undefined, video, { screenshots: { entries } }), [])
})
