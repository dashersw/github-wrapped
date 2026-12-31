import { DateTime } from 'luxon'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Config } from './types.ts'

type Products = NonNullable<Config['products']>

// Match the repository itself, including links to a release or commit,
// and the numeric store ID across regions and localized titles.
function sourceKey(source: unknown) {
  if (typeof source !== 'string' || !URL.canParse(source)) {
    return
  }

  const url = new URL(source)

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    return
  }

  if (url.hostname === 'github.com') {
    const repo = url.pathname.match(/^\/([\w.-]+\/[\w.-]+)(?:\/|$)/)?.[1]

    return repo && 'repo/' + repo.toLowerCase().replace(/\.git$/, '')
  }

  if (url.hostname === 'apps.apple.com') {
    const id = url.pathname.match(/\/app\/(?:[^/]+\/)?id(\d+)\/?$/)?.[1]

    return id && 'app/' + id
  }
}

function labelKey(value: string) {
  return value
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]/gu, '')
}

// A new name on HEAD can be a later rebrand. Only flag divergent names
// on matching public repositories. Never substitute a current title.
function reviewTitles(data: Record<string, unknown>, products: Products) {
  const rows: number[] = []

  if (!Array.isArray(data.leads)) {
    return rows
  }

  for (const [i, row] of data.leads.entries()) {
    if (typeof row?.readmeHeading !== 'string') {
      continue
    }

    const key = sourceKey(row.repository)

    if (!key?.startsWith('repo/')) {
      continue
    }

    const linked = products.filter((p) => sourceKey(p.source) === key)
    const heading: string = row.readmeHeading
    const name = heading.split(/\s+[-–—|]\s+|[:,]\s+/u, 1)[0]
    const titles = [labelKey(heading), labelKey(name)]

    if (linked.length && !linked.some((p) => titles.includes(labelKey(p.name)))) {
      rows.push(i + 1)
    }
  }

  return rows
}

function readListing(path: string): unknown {
  const info = lstatSync(path, { throwIfNoEntry: false })

  if (!info) {
    return undefined
  }

  if (!info.isFile() || info.size > 16 * 1024 * 1024) {
    throw new Error('Invalid listing')
  }

  return JSON.parse(readFileSync(path, 'utf8'))
}

// Compare independent inventories before ordering the edit. The store
// publisher's work still needs a human attribution and release-date check.
// Report row numbers only, never source URLs, identifiers or private text.
export function reviewCoverage(
  root: string,
  products: Products,
  year: number,
  zone?: string,
  read = readListing,
) {
  const sources = new Set(products.map((p) => sourceKey(p.source)).filter(Boolean))
  const names = new Set(products.map((p) => p.name.trim().toLowerCase().normalize('NFC')))
  const notes: string[] = []

  for (const kind of ['leads', 'apps']) {
    const file = 'public-' + kind + '.json'
    const path = join(root, file)

    try {
      const raw = read(path)

      if (raw === undefined) {
        continue
      }

      const data = raw as Record<string, unknown>
      const repos = kind === 'leads'
      const field = repos ? 'newPersonalRepositories' : 'apps'
      const rows = data[field]

      if (!Array.isArray(rows)) {
        throw new Error()
      }

      if (repos && year !== data.year) {
        notes.push('Refresh public-leads.json for this year.')
        continue
      }

      if (repos && zone && zone !== data.zone) {
        notes.push('Check the timezone in public-leads.json against this run.')
      }

      if (repos) {
        const titles = reviewTitles(data, products)

        if (titles.length) {
          notes.push(
            'Check public-leads.json / leads rows ' +
              titles.join(', ') +
              ' (counting from 1). The linked README headings differ from the product names. ' +
              'Verify the title shown at release. Check for renamed projects, subtitles and separate products in one repository.',
          )
        }
      }

      const review: number[] = []

      for (const [i, row] of rows.entries()) {
        if (repos) {
          if (!sources.has(sourceKey(row))) {
            review.push(i + 1)
          }

          continue
        }

        const app = row as { firstRelease?: string; title?: string; url?: string }
        const date =
          typeof app?.firstRelease === 'string'
            ? DateTime.fromISO(app.firstRelease, { zone: zone ?? 'UTC' })
            : undefined

        if (date?.isValid && date.year !== year) {
          continue
        }

        const listed =
          typeof app?.title === 'string' &&
          names.has(app.title.toLowerCase().trim().normalize('NFC'))

        if (!listed && !sources.has(sourceKey(app?.url))) {
          review.push(i + 1)
        }
      }

      if (review.length) {
        notes.push(
          file +
            ' / ' +
            field +
            ' rows ' +
            review.join(', ') +
            ' (counting from 1) are outside the current edit. ' +
            (repos
              ? 'Check demos and renamed projects.'
              : 'Verify release dates, team credit and companion products.') +
            ' Keep the longlist in research notes. Include only selected highlights in products.',
        )
      }

      if (!repos && data.limitReached) {
        notes.push('The store lookup reached its limit. Check the complete publisher catalog.')
      }
    } catch {
      notes.push('Review ' + file + ' manually. Could not compare this file.')
    }
  }

  return notes
}
