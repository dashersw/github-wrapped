import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { DateTime } from 'luxon'
import { api, newPersonalRepository, pages, repositories, type Page } from './github.ts'
import { mediaLinks, mediaQuery, type MediaFolders } from './media.ts'

interface Profile {
  login: string
  url: string
  websiteUrl?: string | null
}

interface Detail extends MediaFolders {
  id: string
  visibility: string
  owner: Profile
  homepageUrl: string | null
  readme?: { text?: string | null } | null
  url: string
  isArchived: boolean
  defaultBranchRef: {
    target: { oid?: string; history: Page<{ url: string; authoredDate: string }> }
  } | null
  releases: {
    nodes: { url: string; publishedAt: string | null; isDraft: boolean; isPrerelease: boolean }[]
  }
}

// Read only the first plausible title. A repository's heading may be a
// package, a brand with a tagline or an old name. It is evidence to check.
export function readmeHeading(markdown?: string | null) {
  if (!markdown) {
    return
  }

  const lines = markdown
    .slice(0, 12000)
    .replace(/<!--[\s\S]*?(?:-->|$)/gu, '\n')
    .split(/\r?\n/)

  for (const [i, line] of lines.slice(0, 50).entries()) {
    if (/^\s*(?:\x60{3}|~{3}|#{2,}\s)/.test(line)) {
      return
    }

    const raw =
      line.match(/^ {0,3}#\s+(.+)/)?.[1] ??
      line.match(/<h1(?:\s[^>]*)?>(.*?)<\/h1>/i)?.[1] ??
      (/^ {0,3}={3,}\s*$/.test(lines[i + 1] ?? '') ? line : undefined)

    if (!raw) {
      continue
    }

    const label = raw
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/[*\x60]|\s+#+\s*$/g, '')
      .replace(/&amp;/gi, '&')
      .replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ')
      .trim()

    if (
      !label ||
      label.length > 144 ||
      /(?:[a-z]+:\/\/|\bwww\.|@[^/\s]+\.[a-z]+)|^(?:overview|introduction|readme|installation|usage|getting started|faq)$/i.test(
        label,
      )
    ) {
      return
    }

    return label
  }
}

// A discovery pass is intentionally wider than the commit totals. Keep older,
// transferred and team projects in the queue, even without an authored commit.
// Read the public root README only on request. Never follow links from it.
export function discover(year: number, zone: string, request = api, titles = false, media = false) {
  const start = DateTime.fromObject({ year, month: 1, day: 1 }, { zone })

  if (!Number.isInteger(year) || year < 1 || !start.isValid || start > DateTime.now()) {
    throw new Error('Choose a valid timezone and a year that has started.')
  }

  const query = (query: string, variables: Record<string, unknown>) =>
    request('graphql', { query, variables })
  const { viewer } = query('{viewer{id login url websiteUrl}}', {}) as {
    viewer: Profile & { id: string }
  }
  const list = new Map(
    [...repositories(viewer, {}, start.toMillis(), query)].map((repo) => [repo.id, repo]),
  )
  const ids = [...list.keys()]
  const publishers = new Map<string, Profile>()
  const leads = []
  const end = DateTime.min(start.plus({ years: 1 }), DateTime.now())!.toMillis()
  const newPersonalRepositories: string[] = []
  const body = (
    first: boolean,
  ) => `query($ids:[ID!]!, $author:ID!, $from:GitTimestamp!, $cursor:String, $size:Int!){
    nodes(ids:$ids){... on Repository{
      id visibility url homepageUrl isArchived owner{login url ... on Organization{websiteUrl}}
      ${first && (titles || media) ? 'readme:object(expression:"HEAD:README.md"){... on Blob{text}}' : ''}
      ${first && media ? mediaQuery : ''}
      defaultBranchRef{target{... on Commit{
        ${first && media ? 'oid' : ''}
        history(first:$size,after:$cursor,author:{id:$author},since:$from){
          nodes{url authoredDate} pageInfo{hasNextPage endCursor}
        }
      }}}
      releases(first:5,orderBy:{field:CREATED_AT,direction:DESC}){
        nodes{url publishedAt isDraft isPrerelease}
      }
    }}
  }`

  function details(batch: string[], cursor: string | null = null) {
    const { nodes } = query(body(!cursor), {
      ids: batch,
      author: viewer.id,
      from: start.toUTC().toISO(),
      cursor,
      size: cursor ? 100 : 20,
    }) as { nodes: (Detail | null)[] }

    if (nodes.length !== batch.length || nodes.some((node, j) => node?.id !== batch[j])) {
      throw new Error('A public listing changed during discovery. Retry the inventory.')
    }

    return nodes
  }

  // The head may be a later year's update or an old commit replayed recently.
  // Match by author date in the recap zone, just as the activity collector does.
  function authorExample(info: Detail) {
    const history = pages((cursor) => {
      const current = cursor ? details([info.id], cursor)[0] : info

      if (current?.visibility !== 'PUBLIC' || current.url !== info.url) {
        throw new Error('A public listing changed during discovery. Retry the inventory.')
      }

      return (
        current.defaultBranchRef?.target.history ?? { nodes: [], pageInfo: { hasNextPage: false } }
      )
    })

    for (const item of history) {
      const authored = Date.parse(item.authoredDate)

      if (authored >= start.toMillis() && authored < end) {
        return item
      }
    }
  }

  // Keep the request small when it may contain several full Markdown files.
  const batchSize = titles || media ? 6 : 20

  for (let i = 0; i < ids.length; i += batchSize) {
    for (const info of details(ids.slice(i, i + batchSize))) {
      // Visibility may have changed since the first listing. Check it again.
      if (info?.visibility !== 'PUBLIC') {
        continue
      }

      const repo = list.get(info.id)!
      const owner = info.owner

      if (owner.login !== repo.owner.login) {
        throw new Error('A repository changed owners during discovery. Retry the inventory.')
      }

      const releaseLinks = info.releases.nodes
        .filter(
          (r) =>
            !r.isDraft && r.publishedAt && DateTime.fromISO(r.publishedAt, { zone }).year === year,
        )
        .map(({ url, publishedAt, isPrerelease }) => ({ url, publishedAt, isPrerelease }))

      if (owner.login !== viewer.login) {
        publishers.set(owner.login, owner)
      }

      if (newPersonalRepository(repo, viewer.login, start.toMillis(), end)) {
        newPersonalRepositories.push(info.url)
      }

      const heading = titles && readmeHeading(info.readme?.text)
      const views = media
        ? mediaLinks(info.url, info.defaultBranchRef?.target.oid, info.readme?.text, info)
        : []

      leads.push({
        repository: info.url,
        ...(heading && { readmeHeading: heading }),
        ...(views.length && { media: views }),
        ...(info.homepageUrl && { homepage: info.homepageUrl }),
        created: repo.createdAt,
        ...(repo.isFork && { fork: true }),
        ...(info.isArchived && { archived: true }),
        latestAuthorExample: authorExample(info),
        ...(releaseLinks.length && { releaseLinks }),
      })
    }
  }

  return {
    year,
    zone,
    profile: { login: viewer.login, url: viewer.url, websiteUrl: viewer.websiteUrl },
    newPersonalRepositories,
    publishers: [...publishers.values()],
    leads,
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const string = { type: 'string' } as const
    const { values } = parseArgs({
      options: {
        year: string,
        timezone: string,
        out: string,
        titles: { type: 'boolean' },
        media: { type: 'boolean' },
      },
    })
    const zone = values.timezone ?? 'UTC'
    const inventory = discover(
      Number(values.year ?? DateTime.now().setZone(zone).year),
      zone,
      api,
      values.titles,
      values.media,
    )

    writeFileSync(values.out ?? 'public-leads.json', JSON.stringify(inventory, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    console.log(
      `Review the ${inventory.newPersonalRepositories.length} new public personal repositories first, including demos without releases. ` +
        `Check all ${inventory.leads.length} public repositories and ${inventory.publishers.length} related accounts for products and dated milestones.`,
    )
    if (values.media) {
      const illustrated = inventory.leads.filter((row) => row.media?.length)

      console.log(
        `Check the media links in ${illustrated.length} public repositories for screenshots and recordings. Confirm the date, rights and content before use.`,
      )
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Discovery failed.')
    process.exitCode = 1
  }
}
