import assert from 'node:assert/strict'
import test from 'node:test'
import { discover, readmeHeading } from '../src/discover.ts'
import type { api } from '../src/github.ts'

const profile = { login: 'dev', url: 'https://github.com/dev', websiteUrl: 'https://dev.example' }
const print = {
  login: 'print',
  url: 'https://github.com/print',
  websiteUrl: 'https://print.example',
}
const since = '2024-01-01T00:00:00Z'

function page<T>(nodes: T[]) {
  return { nodes, pageInfo: { hasNextPage: false } }
}

test('discovery deduplicates pages, batches public work, preserves older projects and removes drafts and private accounts', () => {
  const sizes: number[] = []
  let titles = false
  let media = false
  const request: typeof api = (path, payload) => {
    assert.equal(path, 'graphql')
    const { query, variables } = payload!

    if (query.includes('organizations(')) {
      return { viewer: { organizations: page([{ login: 'print' }]) } }
    }

    if (query.includes('repositories(')) {
      assert.match(query, /privacy:PUBLIC/)
      const nodes = Array.from({ length: 24 }, (_, n) => ({
        id: String(n),
        visibility: n === 23 ? 'PRIVATE' : 'PUBLIC',
        pushedAt: since,
        createdAt: '2020-01-01T00:00:00Z',
        isFork: n === 5,
        owner: print,
      }))

      return { source: { repositories: page(nodes) } }
    }

    if (query.includes('nodes(ids:')) {
      const ids = variables.ids as string[]

      assert.ok(!ids.includes('23'))
      assert.equal(query.includes('HEAD:README.md'), titles || media)
      assert.equal(query.includes('HEAD:docs/screenshots'), media)
      sizes.push(ids.length)

      return {
        nodes: ids.map((id) => ({
          id,
          visibility: id === '3' ? 'INTERNAL' : 'PUBLIC',
          owner: id === '3' ? { login: 'secret' } : print,
          readme:
            id === '0'
              ? null
              : { text: '# ' + (id === '3' ? 'secret' : 'Visible ' + id) + '\nHidden body' },
          url: 'https://github.com/print/' + id,
          homepageUrl: 'https://print.example/' + id,
          isArchived: id === '1',
          defaultBranchRef: media ? { target: { oid: 'a'.repeat(40), history: page([]) } } : null,
          screenshots: {
            entries: [{ name: id === '3' ? 'secret.png' : 'screen.png', type: 'blob' }],
          },
          releases: {
            nodes: [
              { url: 'hidden-draft', isDraft: true, publishedAt: since },
              { url: 'later', isDraft: false, publishedAt: '2024-12-31T23:10:00Z' },
              {
                url: 'beta',
                isDraft: false,
                publishedAt: '2023-12-31T23:59:00Z',
                isPrerelease: true,
              },
            ],
          },
        })),
      }
    }

    return { viewer: { id: 'viewer_id', ...profile } }
  }

  const result = discover(2024, 'Europe/Paris', request)

  assert.deepEqual(sizes, [20, 3])
  assert.ok(result.leads.every((row) => !('readmeHeading' in row)))
  assert.equal(result.leads.length, 22)
  assert.deepEqual(result.publishers, [print])
  assert.deepEqual(result.profile, profile)
  assert.equal(result.leads[1].archived, true)
  assert.equal(result.leads[4].fork, true)
  assert.equal(result.leads[0].releaseLinks?.[0].url, 'beta')
  assert.doesNotMatch(JSON.stringify(result), /hidden-draft|secret|viewer_id|later/)
  assert.throws(() => discover(2024, 'bad timezone', request), /timezone/)
  assert.throws(
    () =>
      discover(2024, 'UTC', (path, payload) =>
        payload?.query.includes('nodes(ids:') ? { nodes: [] } : request(path, payload),
      ),
    /listing changed/,
  )

  titles = true
  const named = discover(2024, 'Europe/Paris', request, titles)

  assert.deepEqual(sizes.slice(2), [6, 6, 6, 5])
  assert.equal(named.leads[0].readmeHeading, undefined)
  assert.equal(named.leads[1].readmeHeading, 'Visible 1')
  assert.doesNotMatch(JSON.stringify(named), /secret|Hidden body/)
  assert.deepEqual(
    named.leads.map(({ repository }) => repository),
    result.leads.map(({ repository }) => repository),
  )

  media = true
  titles = false
  const illustrated = discover(2024, 'Europe/Paris', request, titles, media)

  assert.equal(illustrated.leads[1].readmeHeading, undefined)
  assert.deepEqual(illustrated.leads[1].media, [
    'https://raw.githubusercontent.com/print/1/' + 'a'.repeat(40) + '/screenshots/screen.png',
  ])
  assert.doesNotMatch(JSON.stringify(illustrated), /secret|Hidden body/)
  assert.ok(named.leads.every((row) => row.media === undefined))
})

test('read only a plausible heading and leave links and formatting behind', () => {
  assert.equal(
    readmeHeading(
      '<!--\n# Other\n-->\n# **[Élan](https://example.org)** ![tests](badge.png) ##\nMore',
    ),
    'Élan',
  )
  assert.equal(readmeHeading('<h1 align="center"><b>Inks</b> &amp; Paper</h1>'), 'Inks & Paper')
  assert.equal(readmeHeading('First Light — 1977\n===\nBody'), 'First Light — 1977')
  assert.equal(readmeHeading('# @scope/Kit\u200b'), '@scope/Kit')

  for (const sample of [
    null,
    '',
    '# Usage',
    '~~~sh\n# example',
    '## Install\n# Another',
    '# https://example.org',
    '# creator@example.org',
    '# ' + 'a'.repeat(145),
    '<!--\n# In a comment',
  ]) {
    assert.equal(readmeHeading(sample), undefined)
  }
})

test('discovery finds in-year work beyond a later head and an older replay, with the same local boundaries as the totals', () => {
  const localStart = '2023-12-31T23:00:00Z'
  const localEnd = '2024-12-31T23:00:00Z'
  const calls: unknown[] = []
  const request: typeof api = (_, payload) => {
    const { query, variables } = payload!

    if (query.includes('organizations(')) {
      return { viewer: { organizations: page([]) } }
    }

    if (query.includes('repositories(')) {
      return {
        source: {
          repositories: page(
            ['new', 'fork', 'next', 'empty', 'team'].map((id) => ({
              id,
              visibility: 'PUBLIC',
              pushedAt: since,
              createdAt: id === 'next' ? localEnd : localStart,
              isFork: id === 'fork',
              owner: id === 'team' ? print : profile,
            })),
          ),
        },
      }
    }

    if (query.includes('nodes(ids:')) {
      const cursor = variables.cursor
      const ids = variables.ids as string[]

      if (cursor) {
        assert.doesNotMatch(query, /HEAD:/)
      }

      calls.push([ids.length, cursor])
      assert.equal(variables.from, '2023-12-31T23:00:00.000Z')
      assert.doesNotMatch(query, /until:/)
      const outside = [
        { url: 'outside', authoredDate: localEnd },
        { url: 'old', authoredDate: '2020-06-02T00:00:00Z' },
      ]
      const inside = { url: 'matching', authoredDate: localStart }

      return {
        nodes: ids.map((id) => ({
          id,
          visibility: 'PUBLIC',
          url: 'https://github.com/' + (id === 'team' ? 'print/' : 'dev/') + id,
          owner: id === 'team' ? print : profile,
          homepageUrl: null,
          isArchived: false,
          releases: { nodes: [] },
          defaultBranchRef: {
            target: {
              history:
                id !== 'new'
                  ? page(outside)
                  : cursor
                    ? page([...outside, inside])
                    : {
                        nodes: outside,
                        pageInfo: { hasNextPage: true, endCursor: 'next' },
                      },
            },
          },
        })),
      }
    }

    return { viewer: { id: 'viewer_id', ...profile } }
  }

  const result = discover(2024, 'Europe/Paris', request)

  assert.deepEqual(calls, [
    [5, null],
    [1, 'next'],
  ])
  assert.deepEqual(result.newPersonalRepositories, [
    'https://github.com/dev/new',
    'https://github.com/dev/empty',
  ])
  assert.deepEqual(result.leads[0].latestAuthorExample, {
    url: 'matching',
    authoredDate: localStart,
  })
  assert.equal(result.leads[3].latestAuthorExample, undefined)
  assert.doesNotMatch(JSON.stringify(result), /outside|2020-06/)
  assert.deepEqual(discover(2024, 'Europe/Paris', request, true), result)
  assert.deepEqual(discover(2024, 'Europe/Paris', request, true, true), result)

  for (const field of ['visibility', 'url', 'owner']) {
    const changed: typeof api = (path, payload) => {
      const value = request(path, payload)

      if (!payload?.query.includes('nodes(ids:')) {
        return value
      }

      const nodes = (value as { nodes: Record<string, unknown>[] }).nodes

      if (field === 'owner') {
        nodes[0].owner = print
      } else if (payload.variables.cursor) {
        nodes[0][field] = field === 'url' ? 'https://github.com/print/renamed' : 'PRIVATE'
      }

      return { nodes }
    }

    assert.throws(() => discover(2024, 'Europe/Paris', changed), /changed/)
  }
})
