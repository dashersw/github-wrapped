import test from 'node:test'
import assert from 'node:assert/strict'
import { basename } from 'node:path'
import { reviewCoverage } from '../src/coverage.ts'

const products = [
  { name: 'New name', source: 'https://github.com/Sample/old-name/releases/tag/r4' },
  { name: 'Notes', source: 'https://apps.apple.com/us/app/notes/id408' },
  { name: 'Cafe\u0301', source: 'user-confirmed' },
]

function review({ leads, apps }: { leads?: unknown; apps?: unknown } = {}) {
  return reviewCoverage('.', products, 2025, 'Europe/Paris', (path) =>
    basename(path) === 'public-leads.json' ? leads : apps,
  )
}

test('match repository and store identities across renamed releases and regional titles', () => {
  assert.deepEqual(
    review({
      leads: {
        year: 2025,
        zone: 'Europe/Paris',
        newPersonalRepositories: ['https://github.com/sample/Old-name.git'],
      },
      apps: {
        apps: [
          { title: 'Notizen', url: 'https://apps.apple.com/de/app/id408?l=de' },
          { title: 'CAFÉ' },
        ],
      },
    }),
    [],
  )
})

test('cross-check independent lists without printing names, URLs or unrelated years', () => {
  const hidden = 'unreviewed'
  const notes = review({
    leads: {
      year: 2025,
      zone: 'Europe/Paris',
      newPersonalRepositories: [
        'https://github.com/sample/old-name',
        'https://github.com/sample/' + hidden,
      ],
    },
    apps: {
      limitReached: true,
      apps: [
        { title: hidden, firstRelease: '2024-12-31T23:15:00Z' },
        { title: hidden, firstRelease: '2025-12-31T23:15:00Z' },
        { title: hidden, firstRelease: 'unknown' },
      ],
    },
  })

  assert.equal(notes.length, 3)
  assert.match(notes[0], /newPersonalRepositories rows 2 /)
  assert.match(notes[1], /apps rows 1, 3 /)
  assert.match(notes[2], /limit/)
  assert.doesNotMatch(notes.join(' '), /unreviewed|https|old-name|Notizen/)
})

test('flag possible title changes by row without trusting the current heading as a historical name', () => {
  const repository = 'https://github.com/sample/Old-name.git'
  const leads = {
    year: 2025,
    zone: 'Europe/Paris',
    newPersonalRepositories: [repository],
    leads: [
      null,
      { repository },
      { repository, readmeHeading: 'New Name — A library' },
      { repository, readmeHeading: 'NewName II' },
      { repository, readmeHeading: 'Different release' },
      { repository: 'https://github.com/other/old-name', readmeHeading: 'Unrelated' },
      { repository: 'user-confirmed', readmeHeading: 'Unrelated' },
    ],
  }
  const notes = review({ leads })

  assert.equal(notes.length, 1)
  assert.match(notes[0], /leads rows 4, 5 /)
  assert.doesNotMatch(notes[0], /NewName|Different|Old-name|https|Unrelated/)
  assert.equal(review({ leads: { ...leads, year: 2023 } }).length, 1)
})

test('optional files can be absent, malformed, outdated or from a different zone', () => {
  assert.deepEqual(review(), [])
  assert.match(review({ apps: { apps: null } })[0], /manually/)
  assert.match(review({ leads: { year: 2024, newPersonalRepositories: [] } })[0], /Refresh/)
  assert.match(
    review({ leads: { year: 2025, zone: 'UTC', newPersonalRepositories: [] } })[0],
    /timezone/,
  )
})
