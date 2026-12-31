import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

interface Listing {
  wrapperType: string
  artistId: number
  trackId?: number
  trackName?: string
  releaseDate?: string
  currentVersionReleaseDate?: string
  screenshotUrls?: string[]
  ipadScreenshotUrls?: string[]
  appletvScreenshotUrls?: string[]
}

// The supplied link is an identifier only. Never fetch its host, query,
// redirect or tracking parameters. Public lookups use one fixed origin.
function identify(link: string) {
  const url = URL.canParse(link) ? new URL(link) : null
  const match = url?.pathname.match(
    /^\/([a-z]{2})\/(app|developer)\/(?:[^/]+\/)?id([1-9]\d{0,14})\/?$/i,
  )

  if (!url || url.origin !== 'https://apps.apple.com' || url.username || url.password || !match) {
    throw new Error('Provide a public apps.apple.com app or developer URL with a country code.')
  }

  return {
    country: match[1].toLowerCase(),
    app: match[2].toLowerCase() === 'app',
    id: Number(match[3]),
  }
}

async function lookup(url: URL) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) })

  if (!response.ok) {
    throw new Error('Store lookup failed. Check the listing and storefront manually.')
  }

  const data = (await response.json()) as { results: Listing[] }

  if (!Array.isArray(data.results)) {
    throw new Error('Incomplete App Store response.')
  }

  return data.results
}

export async function storefront(link: string, request = lookup) {
  const { country, app, id } = identify(link)
  const read = (id: number, entity?: string) => {
    const endpoint = new URL('https://itunes.apple.com/lookup')

    endpoint.searchParams.set('id', String(id))
    endpoint.searchParams.set('country', country)
    if (entity) {
      endpoint.searchParams.set('entity', entity)
      endpoint.searchParams.set('limit', '200')
    }

    return request(endpoint)
  }

  const seed = app
    ? (await read(id)).find((item) => item.wrapperType === 'software' && item.trackId === id)
    : undefined
  const publisher = app ? seed?.artistId : id

  if (!publisher || !Number.isSafeInteger(publisher) || publisher < 1) {
    throw new Error('Could not verify the app publisher. Check the listing manually.')
  }

  const items = new Map<number, Listing>()
  let limitReached = false

  if (seed) {
    items.set(id, seed)
  }

  for (const kind of ['software', 'macSoftware']) {
    const results = await read(publisher, kind)

    if (results.length >= 200) {
      limitReached = true
    }

    for (const entry of results) {
      if (
        entry.wrapperType === 'software' &&
        entry.artistId === publisher &&
        entry.trackId &&
        Number.isSafeInteger(entry.trackId)
      ) {
        items.set(entry.trackId, entry)
      }
    }
  }

  if (!items.size) {
    throw new Error('No apps found here. Check the public developer page and other storefronts.')
  }

  const apps = [...items.entries()].map(([key, row]) => ({
    title: row.trackName,
    url: `https://apps.apple.com/${country}/app/id${key}`,
    firstRelease: row.releaseDate,
    latestVersion: row.currentVersionReleaseDate,
    screenshots:
      (row.screenshotUrls?.length ?? 0) +
      (row.ipadScreenshotUrls?.length ?? 0) +
      (row.appletvScreenshotUrls?.length ?? 0),
  }))

  return {
    publisher: `https://apps.apple.com/${country}/developer/id${publisher}`,
    limitReached,
    apps,
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { out: { type: 'string' } },
    })

    if (positionals.length !== 1) {
      throw new Error('Pass one public App Store link after npm run storefront --')
    }

    const result = await storefront(positionals[0])

    writeFileSync(values.out ?? 'public-apps.json', JSON.stringify(result, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    console.log(
      `Found ${result.apps.length} app listings. Confirm dates, attribution and imagery on each product page.`,
    )
    if (result.limitReached) {
      console.warn('A catalog reached the lookup limit. Review the full publisher listing.')
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Store lookup failed.')
    process.exitCode = 1
  }
}
