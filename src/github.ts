import { spawnSync } from 'node:child_process'
import { DateTime } from 'luxon'

import type { Stats } from './types.ts'

interface Scope {
  includePrivate?: boolean
  ownedOnly?: boolean
}

interface Options extends Scope {
  year: number
  zone: string
  pushes?: boolean
  aliases?: Record<string, string>
  reviewAliases?: boolean
}

interface User {
  login: string
  id: string
}

interface Repository {
  id: string
  owner: { login: string; __typename: 'User' | 'Organization' }
  nameWithOwner: string
  visibility: 'PUBLIC' | 'PRIVATE' | 'INTERNAL'
  createdAt: string
  pushedAt: string | null
  isFork: boolean
}

interface Commit {
  oid: string
  authoredDate: string
}

export interface Page<T> {
  nodes: T[]
  pageInfo: { hasNextPage: boolean; endCursor?: string | null }
}

interface RepoList {
  source: { repositories: Page<Repository> }
}

interface OrgList {
  viewer: { organizations: Page<{ login: string }> }
}

interface History {
  node: { defaultBranchRef: { target: { history: Page<Commit> } } | null } | null
}

interface ActivityPage {
  rows: { timestamp: string; actor?: { login: string } | null; activity_type: string }[]
  next?: string
}

type Variables = Record<string, unknown>

type Query = (query: string, variables: Variables) => unknown

interface Payload {
  query: string
  variables: Variables
}

// Keep request bodies off the command line and suppress errors containing repository names.
export function api(path: string, payload?: Payload): unknown {
  const args = ['api', path, ...(payload ? ['--input', '-'] : ['--include'])]

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = spawnSync('gh', args, {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    })

    if (response.status === 0) {
      if (payload) {
        const { data, errors } = JSON.parse(response.stdout)

        if (!data || errors?.length) {
          throw new Error('Incomplete GitHub response.')
        }

        return data
      }

      const [headers, ...body] = response.stdout.split(/\r?\n\r?\n/)
      const next = headers.match(/<[^>]*[?&]after=([^&>]+)[^>]*>; rel="next"/)?.[1]

      return { rows: JSON.parse(body.join('\n\n')), next }
    }

    if (!/HTTP 50[234]/.test(response.stderr)) {
      break
    }

    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000 * 2 ** attempt)
  }

  throw new Error(
    'GitHub request failed. Check gh auth status, repository access and gh api rate_limit.',
  )
}

export function* pages<T>(fetchPage: (cursor: string | null) => Page<T>) {
  let cursor: string | null = null

  do {
    const { nodes, pageInfo } = fetchPage(cursor)

    yield* nodes
    if (!pageInfo.hasNextPage) {
      return
    }

    if (!pageInfo.endCursor || pageInfo.endCursor === cursor) {
      throw new Error('GitHub pagination stalled.')
    }

    cursor = pageInfo.endCursor
  } while (cursor)
}

export function* repositories(user: User, options: Scope, start: number, query: Query) {
  const { includePrivate, ownedOnly } = options

  function* list(org?: string) {
    const scope = org ? 'organization(login:$org)' : 'viewer'
    const affiliations = org
      ? ''
      : ownedOnly
        ? ',affiliations:[OWNER]'
        : ',affiliations:[OWNER,COLLABORATOR,ORGANIZATION_MEMBER]'
    const body = `query($cursor:String${org ? ',$org:String!' : ''}){
    source:${scope}{repositories(first:100,after:$cursor,orderBy:{field:PUSHED_AT,direction:DESC}${includePrivate ? '' : ',privacy:PUBLIC'}${affiliations}){
      nodes{id nameWithOwner visibility pushedAt createdAt isFork owner{login __typename}}
      pageInfo{hasNextPage endCursor}
    }}}`

    for (const repo of pages(
      (cursor) => (query(body, { cursor, org }) as RepoList).source.repositories,
    )) {
      if (!repo.pushedAt) {
        continue
      }

      if (Date.parse(repo.pushedAt) < start) {
        break
      }

      if (ownedOnly && repo.owner.login !== user.login) {
        continue
      }

      if (includePrivate || repo.visibility === 'PUBLIC') {
        yield repo
      }
    }
  }

  yield* list()
  if (ownedOnly) {
    return
  }

  const body =
    'query($cursor:String){viewer{organizations(first:100,after:$cursor){nodes{login} pageInfo{hasNextPage endCursor}}}}'

  for (const org of pages((cursor) => (query(body, { cursor }) as OrgList).viewer.organizations)) {
    yield* list(org.login)
  }
}

function history(repo: Repository, user: User, start: DateTime, query: Query) {
  // An amend or rebase in a later year can preserve the original author
  // date. GitHub's "until" would hide that commit before we read it.
  const body = `query($repo:ID!,$user:ID!,$cursor:String,$start:GitTimestamp!){
   node(id:$repo){... on Repository{defaultBranchRef{target{... on Commit{
     history(first:100,after:$cursor,author:{id:$user},since:$start){
       nodes{oid authoredDate} pageInfo{hasNextPage endCursor}
     }
   }}}}}
 }`

  return pages((cursor) => {
    const { node } = query(body, {
      repo: repo.id,
      user: user.id,
      cursor,
      start: start.toUTC().toISO(),
    }) as History

    if (!node) {
      throw new Error('Repository became unavailable.')
    }

    return node.defaultBranchRef?.target.history ?? { nodes: [], pageInfo: { hasNextPage: false } }
  })
}

export function pushed(
  repo: Pick<Repository, 'nameWithOwner'>,
  login: string,
  start: number,
  end: number,
  request: (url: string) => unknown = api,
) {
  for (const type of ['push', 'force_push']) {
    const url = `repos/${repo.nameWithOwner}/activity?actor=${encodeURIComponent(login)}&activity_type=${type}&per_page=100&direction=desc`
    let cursor: string | undefined

    do {
      const { rows, next } = request(url + (cursor ? '&after=' + cursor : '')) as ActivityPage

      for (const row of rows) {
        const when = Date.parse(row.timestamp)

        if (when < start) {
          break
        }

        if (when < end && row.actor?.login === login && row.activity_type === type) {
          return true
        }
      }

      if (!rows.length || !next || Date.parse(rows[rows.length - 1].timestamp) < start) {
        break
      }

      if (next === cursor) {
        throw new Error('Activity pagination stalled.')
      }

      cursor = next
    } while (cursor)
  }

  return false
}

export function summarize(
  rows: Iterable<Commit & { visible: boolean; personalRepo?: string }>,
  year: number,
  zone: string,
  through: number,
  before = Infinity,
) {
  const days = Array<number>(through).fill(0)
  const hours = Array<number>(24).fill(0)
  const seen = new Map<string, boolean>()
  const personal = new Set<string>()

  for (const { oid, authoredDate, visible, personalRepo } of rows) {
    const time = DateTime.fromISO(authoredDate, { zone })

    if (!time.isValid) {
      throw new Error('Invalid author timestamp.')
    }

    if (time.year !== year || time.ordinal > through || time.toMillis() >= before) {
      continue
    }

    if (!visible && personalRepo) {
      personal.add(personalRepo)
    }

    if (!seen.has(oid)) {
      days[time.ordinal - 1]++
      hours[time.hour]++
    }

    seen.set(oid, visible || seen.get(oid) || false)
  }

  return {
    days,
    hours,
    private: [...seen.values()].filter((x) => !x).length,
    ...(personal.size ? { personalPrivateRepos: personal.size } : {}),
  }
}

// Only an explicit mapping may merge owners. A suffix is a reason to check evidence.
export function organizationNames(input: Options['aliases'], review = false) {
  if (review && !input) {
    throw new Error(
      'Review organization aliases before counting pushes. Set aliases to {} if none apply.',
    )
  }

  if (input !== undefined && (!input || typeof input !== 'object' || Array.isArray(input))) {
    throw new Error('Expected an organization alias map.')
  }

  const aliases = new Map<string, string>()
  const seen = new Set<string>()

  for (const [from, to] of Object.entries(input ?? {})) {
    const login = from.trim().toLowerCase()

    if (!login || typeof to !== 'string' || !to.trim() || aliases.has(login)) {
      throw new Error('Check organization aliases for empty or duplicate logins.')
    }

    aliases.set(login, to.trim().toLowerCase())
  }

  function resolve(login: string) {
    const path = new Set<string>()

    while (aliases.has(login) && aliases.get(login) !== login) {
      if (path.has(login)) {
        throw new Error('Circular organization aliases.')
      }

      path.add(login)
      login = aliases.get(login)!
    }

    return login
  }

  for (const login of aliases.keys()) {
    resolve(login)
  }

  return (name: string) => {
    const login = name.toLowerCase()

    if (review && !seen.has(login)) {
      seen.add(login)

      for (const org of seen) {
        const base = org.replace(/^(legacy|old|archive|mirror)-|-(legacy|old|archive|mirror)$/, '')

        if (org !== base && seen.has(base) && !aliases.has(org) && resolve(base) !== org) {
          throw new Error(
            'Possible legacy, archive or mirror organization. Research the pair and map the alternate login to its owner or to itself if distinct.',
          )
        }
      }
    }

    return resolve(login)
  }
}

export function newPersonalRepository(repo: Repository, login: string, start: number, end: number) {
  const created = Date.parse(repo.createdAt)

  return (
    repo.visibility === 'PUBLIC' &&
    repo.owner.login === login &&
    !repo.isFork &&
    created >= start &&
    created < end
  )
}

export function collect(options: Options, request = api): Stats {
  const { year, zone, pushes } = options
  const organization = organizationNames(options.aliases, pushes && options.reviewAliases)
  const start = DateTime.fromObject({ year, month: 1, day: 1 }, { zone })
  const end = DateTime.min(
    start.plus({ years: 1 }),
    DateTime.now().setZone(zone).startOf('second').plus(1000),
  )

  if (!start.isValid || !end || end <= start) {
    throw new Error('Choose a valid timezone and a year that has started.')
  }

  const query: Query = (query, variables) => request('graphql', { query, variables })
  const user = (query('{viewer{id login}}', {}) as { viewer: User }).viewer
  const repos = new Map<string, Repository>()

  for (const r of repositories(user, options, start.toMillis(), query)) {
    repos.set(r.id, r)
  }

  const orgs = new Set<string>()
  const pushedRepos = new Set<string>()
  let projects = 0

  function* rows() {
    let index = 0

    for (const repo of repos.values()) {
      if (index++ % 20 === 0) {
        console.log(`Checking repository ${index} of ${repos.size}`)
      }

      const visible = repo.visibility === 'PUBLIC'
      const owner = repo.owner.login

      if (newPersonalRepository(repo, user.login, start.toMillis(), end.toMillis())) {
        projects++
      }

      if (pushes && pushed(repo, user.login, start.toMillis(), end.toMillis(), request)) {
        const isOrg = repo.owner.__typename === 'Organization'
        const canonical = isOrg ? organization(owner) : owner.toLowerCase()

        pushedRepos.add(canonical + '/' + repo.nameWithOwner.split('/')[1].toLowerCase())
        if (isOrg) {
          orgs.add(canonical)
        }
      }

      // This metric describes personal repositories, never the number of
      // unpublished products. A private implementation may serve a public app.
      const personalRepo =
        options.includePrivate &&
        !visible &&
        repo.owner.__typename === 'User' &&
        owner.toLowerCase() === user.login.toLowerCase() &&
        !repo.isFork
          ? repo.id
          : undefined

      for (const commit of history(repo, user, start, query)) {
        yield { ...commit, visible, personalRepo }
      }
    }
  }

  const data = summarize(rows(), year, zone, end.minus(1000).ordinal, end.toMillis())

  return {
    ...(options.includePrivate ? { personalPrivateRepos: 0 } : {}),
    ...data,
    projects,
    ...(pushes ? { repos: pushedRepos.size, orgs: orgs.size } : {}),
  }
}
