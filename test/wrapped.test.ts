import { checkScore, requireMusic } from '../src/cli.ts'
import { motions } from '../src/motion.ts'
import { createCanvas } from '@napi-rs/canvas'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  collect,
  organizationNames,
  pages,
  pushed,
  repositories,
  summarize,
} from '../src/github.ts'
import { cards, demo } from '../src/cards.ts'
import { scene } from '../src/studio.ts'
import { combine } from '../src/combine.ts'

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const page = <T>(nodes: T[]) => ({ nodes, pageInfo: { hasNextPage: false } })
const user = { login: 'tester', id: 'u' }
const time = '2024-06-02T11:00:00Z'
const repo = (login: string) => ({
  id: login,
  owner: { login, __typename: 'Organization' },
  nameWithOwner: login + '/hidden',
  visibility: 'PRIVATE',
  pushedAt: time,
  createdAt: time,
  isFork: false,
})
const push = (timestamp: string) => ({ timestamp, actor: user, activity_type: 'push' })

test('commit IDs count once across visibility and local year boundaries', () => {
  const rows = (
    [
      ['a', '2023-12-31T23:10:00Z', false],
      ['a', '2023-12-31T23:10:00Z', true],
      ['b', '2024-02-29T22:00:00Z', false],
      ['c', '2024-12-31T23:00:00Z', true],
    ] as const
  ).map(([oid, authoredDate, visible]) => ({ oid, authoredDate, visible }))
  const x = summarize(rows, 2024, 'Europe/Paris', 366)

  assert.deepEqual(
    [x.days.length, x.days[0], x.days[59], sum(x.days), x.private, x.hours[0]],
    [366, 1, 1, 2, 1, 1],
  )
})

test('a later amend keeps the original local author day across New Year and pagination', () => {
  const second = '2024-12-31T23:00:00Z'
  const first = { oid: 'rewritten', authoredDate: '2024-12-31T22:59:59Z' }
  const data = collect({ year: 2024, zone: 'Europe/Paris', includePrivate: true }, (_, payload) => {
    const { query, variables } = payload!

    if (query.includes('repositories(')) {
      return { source: { repositories: page([{ ...repo('team'), pushedAt: second }]) } }
    }

    if (query.includes('organizations(')) {
      return { viewer: { organizations: page([]) } }
    }

    if (query.includes('history(')) {
      assert.equal(variables.start, '2023-12-31T23:00:00.000Z')

      // GitHub filters the commit timestamp. The original author timestamp
      // of the amended commit is still inside the requested year.
      const history = query.includes('until:')
        ? page([])
        : variables.cursor
          ? page([first, { oid: 'older', authoredDate: '2023-12-31T22:59:59Z' }])
          : {
              nodes: [{ oid: 'next', authoredDate: second }],
              pageInfo: { hasNextPage: true, endCursor: 'before' },
            }

      return { node: { defaultBranchRef: { target: { history } } } }
    }

    return { viewer: user }
  })

  assert.deepEqual([sum(data.days), data.days[365], data.hours[23], data.private], [1, 1, 1, 1])
})

test('a partial year ends at the collection instant even within the last day', () => {
  const before = Date.parse('2024-06-02T11:00:01Z')
  const data = summarize(
    [
      { oid: 'now', authoredDate: time, visible: true },
      { oid: 'later', authoredDate: '2024-06-02T11:00:01Z', visible: false },
    ],
    2024,
    'UTC',
    154,
    before,
  )

  assert.deepEqual([data.days[153], data.hours[11], data.private], [1, 1, 0])
})

test('fictional data, streaks and card geometry', async () => {
  const data = demo(2024)

  assert.equal(sum(data.days), sum(data.hours))
  assert.deepEqual(data, demo(2024))
  data.days = [0, 1, 1, 0, 1, 2, 4]
  const list = cards(data, 2024, true)

  assert.equal(list[1].line1, '3 days in a row')
  assert.equal(list[2].line1, 'January 07')

  for (const [i, spec] of list.entries()) {
    const { poster } = await scene(spec, i, list.length, 'Demo', 2024, data.days)

    assert.deepEqual([poster.width, poster.height], [1080, 1350])
  }
})
test('REST activity follows the opaque next cursor', () => {
  const found = pushed(repo('a'), user.login, Date.UTC(2024, 0, 1), Date.UTC(2025, 0, 1), (url) =>
    url.includes('&after=next')
      ? { rows: [push(time)] }
      : { rows: [push('2025-02-02T00:00:00Z')], next: 'next' },
  )

  assert.equal(found, true)
})
test('private results contain only totals and combine archive names', () => {
  const data = collect(
    {
      year: 2024,
      zone: 'UTC',
      includePrivate: true,
      pushes: true,
      aliases: { archive: 'original' },
    },
    (path, payload) => {
      if (!payload || path !== 'graphql') {
        return { rows: [push(time)] }
      }

      const { query } = payload

      if (query.includes('repositories(')) {
        return { source: { repositories: page([repo('archive'), repo('original')]) } }
      }

      if (query.includes('organizations(')) {
        return { viewer: { organizations: page([]) } }
      }

      if (query.includes('history(')) {
        return {
          node: {
            defaultBranchRef: { target: { history: page([{ oid: 'hash', authoredDate: time }]) } },
          },
        }
      }

      return { viewer: user }
    },
  )

  assert.deepEqual([data.repos, data.orgs, data.private], [1, 1, 1])
  assert.doesNotMatch(JSON.stringify(data), /archive|original|hidden|hash|tester/)
})
test('only opt-in readers see the count of active, personally owned private non-forks', () => {
  const mine = { ...repo(user.login), owner: { login: user.login, __typename: 'User' } }
  const list = [
    mine,
    { ...mine, id: 'archive', createdAt: '2020-03-16T11:00:00Z' },
    { ...mine, id: 'fork', isFork: true },
    { ...mine, id: 'next' },
    { ...mine, id: 'open', visibility: 'PUBLIC' },
    repo('team'),
    { ...mine, id: 'elsewhere', owner: { login: 'collaborator', __typename: 'User' } },
  ]

  for (const includePrivate of [true, false]) {
    const data = collect({ year: 2024, zone: 'Europe/Paris', includePrivate }, (_, payload) => {
      const { query, variables } = payload!

      if (query.includes('repositories(')) {
        return { source: { repositories: page(list) } }
      }

      if (query.includes('organizations(')) {
        return { viewer: { organizations: page([]) } }
      }

      if (query.includes('history(')) {
        const authoredDate = variables.repo === 'next' ? '2024-12-31T23:15:00Z' : time
        const history = page(
          ['one', 'two'].map((oid) => ({ oid: oid + variables.repo, authoredDate })),
        )

        return { node: { defaultBranchRef: { target: { history } } } }
      }

      return { viewer: user }
    })

    assert.equal('personalPrivateRepos' in data, includePrivate)
    assert.equal(data.personalPrivateRepos, includePrivate ? 2 : undefined)
    assert.equal(sum(data.days), includePrivate ? 12 : 2)
    assert.doesNotMatch(JSON.stringify(data), /collaborator|archive|team|tester/)
  }
})

test('owned-only verifies actual owner', () => {
  const nodes = ['tester', 'org'].map((login) => ({ ...repo(login), visibility: 'PUBLIC' }))
  const result = [
    ...repositories(user, { ownedOnly: true }, 0, () => ({
      source: { repositories: page(nodes) },
    })),
  ]

  assert.deepEqual(
    result.map((r) => r.owner.login),
    ['tester'],
  )
})
test('public defaults filter nonpublic records locally too', () => {
  const result = [
    ...repositories(user, {}, 0, (q) => {
      if (q.includes('organizations(')) {
        return { viewer: { organizations: page([]) } }
      }

      assert.match(q, /privacy:PUBLIC/)

      return { source: { repositories: page([repo('secret')]) } }
    }),
  ]

  assert.equal(result.length, 0)
})
test('GitHub pagination refuses a stuck cursor', () => {
  assert.throws(
    () => [...pages(() => ({ nodes: [], pageInfo: { hasNextPage: true, endCursor: 'repeat' } }))],
    /stalled/,
  )
})
test('combine refuses overwrites', () => {
  assert.throws(() => combine('package.json', ['a', 'b']), /already exists/)
})

test('all motion styles move the central artwork after text settles', async () => {
  assert.equal(new Set(motions).size, 55)
  const canvas = createCanvas(1080, 1920)
  const c = canvas.getContext('2d')

  for (const motion of motions) {
    const item = await scene(
      { motion, title: 'Test', line1: 'First', line2: 'Second' },
      0,
      1,
      'Demo',
      2026,
      demo(2026).days,
    )

    function sample(t: number) {
      item.paint(c, t, 3, 0.5)

      return c.getImageData(240, 750, 600, 400).data
    }

    const before = sample(0.35)
    const after = sample(0.61)

    assert.ok(
      before.some((v, i) => v !== after[i]),
      motion,
    )
    assert.deepEqual(sample(0.35), before)
  }
})

test('scored exports reject missing tracks before rendering', () => {
  assert.throws(() => requireMusic([undefined]), /Missing soundtrack/)
})

test('reviewed organization aliases resolve chains and flag likely duplicates without naming owners', () => {
  assert.throws(() => organizationNames(undefined, true), /Review organization/)
  assert.throws(() => organizationNames({ a: 'b', b: 'a' }), /Circular/)
  assert.throws(() => organizationNames({ a: 'b', A: 'b' }), /duplicate/)
  assert.throws(() => organizationNames({ a: ' ' }), /empty/)
  const resolved = organizationNames({ 'Studio-Legacy': 'former', former: 'Studio' }, true)

  assert.equal(new Set(['studio', 'STUDIO-Legacy', 'former'].map(resolved)).size, 1)

  for (const pair of [
    ['unit', 'unit-legacy'],
    ['legacy-unit', 'unit'],
  ]) {
    const resolve = organizationNames({}, true)

    resolve(pair[0])
    assert.throws(
      () => resolve(pair[1]),
      (error: Error) => /Possible/.test(error.message) && !error.message.includes('unit'),
    )
  }

  const separate = organizationNames({ 'unit-mirror': 'unit-mirror' }, true)

  assert.equal(new Set(['unit', 'unit-mirror', 'unitary'].map(separate)).size, 3)
})

test('series scores must cover the whole cut with audible openings and endings', () => {
  const data = new Int16Array(30 * 12000 * 2)

  assert.throws(() => checkScore(data, 1), /silent/)
  data[0] = 100
  assert.throws(() => checkScore(data, 1), /silent/)
  data[data.length - 1] = -100
  assert.throws(() => checkScore(data.slice(0, 24000), 1), /30-second/)
  assert.throws(() => checkScore(data, 1), /silent/)
  data.fill(200, 0, 24000)
  data.fill(-200, -24000)
  assert.throws(() => checkScore(data, 1), /extended silence/)
  data.fill(200, 24000, -24000)
  assert.doesNotThrow(() => checkScore(data, 1))
})
