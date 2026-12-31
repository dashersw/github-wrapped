import { parse, type DefaultTreeAdapterTypes as Html } from 'parse5'
import { DateTime } from 'luxon'
import { pathToFileURL } from 'node:url'

type Element = Html.Element

type Lead = { title: string; url?: string; date?: string }

const attr = (node: Element, key: string) => node.attrs.find((a) => a.name === key)?.value
const heading = (node: Element) => /^h[1-6]$/.test(node.tagName)
const ignored = new Set(['script', 'style', 'template', 'noscript', 'form', 'svg'])

function* walk(node: Html.Node): Generator<Html.Node> {
  const stack = [node]

  while (stack.length) {
    const current = stack.pop()!

    if (
      'tagName' in current &&
      (ignored.has(current.tagName) || attr(current, 'hidden') !== undefined)
    ) {
      continue
    }

    yield current
    if ('childNodes' in current) {
      for (let i = current.childNodes.length - 1; i >= 0; i--) {
        stack.push(current.childNodes[i])
      }
    }
  }
}

function elements(node: Html.Node) {
  return [...walk(node)].filter((n): n is Element => 'tagName' in n)
}

function ancestor(node: Element, tag: string) {
  let parent = node.parentNode

  while (parent && 'tagName' in parent) {
    if (parent.tagName === tag) {
      return parent
    }

    parent = parent.parentNode
  }
}

function label(node: Element) {
  // An inline change of weight can be in the middle of a brand name.
  const words = [...walk(node)].map((n) => {
    if ('value' in n) {
      return n.value
    }

    return 'tagName' in n && /^(br|p|div|li|time|h[1-6])$/.test(n.tagName) ? ' ' : ''
  })

  return clean(words.join('').trim() || attr(node, 'aria-label') || '')
}

function clean(value: string) {
  return value
    .replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ')
    .trim()
    .slice(0, 160)
}

// Keep the publisher's date, even if converting the timestamp to UTC
// would place it on a different day. Ignore free text and build timestamps.
function dateOnly(value?: string) {
  return value && /^\d{4}-\d\d-\d\d(?:T|$)/i.test(value) && DateTime.fromISO(value).isValid
    ? value.slice(0, 10)
    : undefined
}

// Site markup is untrusted. Never execute it, follow links, resolve a base
// supplied in the document or carry credentials and query strings into a plan.
function address(value?: string, base?: string) {
  if (!value || !URL.canParse(value, base)) {
    return
  }

  const url = new URL(value, base)

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    return
  }

  url.search = ''
  if (/[?=&]/.test(url.hash)) {
    url.hash = ''
  }

  return url.href
}

export function catalogue(source: string, html: string) {
  const page = address(source)

  if (!page || !html.trim()) {
    throw new Error('Provide the public page URL and pipe its HTML into the command.')
  }

  const document = elements(parse(html))
  const main = document.find((n) => n.tagName === 'main')
  const nodes = main ? elements(main) : document.filter((n) => !ancestor(n, 'head'))
  const entries = new Map<string, Lead>()
  const media = new Set<string>()
  const images = new Map<string, { url: string; alt?: string }>()
  const published = new Set<string>()
  const updated = new Set<string>()
  const times = new Set<string>()
  const sections = new Map<Element, { targets: Set<string>; date?: string }>()

  // The logo is often in the site header and preview art in the page head.
  // List these separately. A preview is not evidence of an interface in use.
  for (const node of document) {
    if (node.tagName === 'meta' && ancestor(node, 'head')) {
      const property = attr(node, 'property')?.toLowerCase()
      const value = attr(node, 'content')
      const day = dateOnly(value)

      if (day && property === 'article:published_time') {
        published.add(day)
      } else if (day && property === 'article:modified_time') {
        updated.add(day)
      } else if (property === 'og:image') {
        const url = address(value, page)

        if (url) {
          images.set(url, { url })
        }
      }
    } else if (node.tagName === 'img' || node.tagName === 'video') {
      const image = node.tagName === 'img'
      const url = address(attr(node, image ? 'src' : 'poster'), page)

      if (url) {
        const alt = clean(attr(node, 'alt') ?? '')

        if (alt || !images.has(url)) {
          images.set(url, alt ? { url, alt } : { url })
        }
      }
    }
  }

  function summary(container: Element) {
    const saved = sections.get(container)

    if (saved) {
      return saved
    }

    const children = elements(container)
    const links = children
      .filter((n) => n.tagName === 'a')
      .map((n) => address(attr(n, 'href'), page))
    const targets = new Set(links.filter((href): href is string => Boolean(href)))
    const times = children.filter((n) => n.tagName === 'time')
    const date = times.length === 1 ? dateOnly(attr(times[0], 'datetime')) : undefined
    const result = { targets, date }

    sections.set(container, result)

    return result
  }

  for (const node of nodes) {
    const tag = node.tagName
    const src = address(attr(node, 'src'), page)

    if (tag === 'time' && !ancestor(node, 'a')) {
      const day = dateOnly(attr(node, 'datetime'))

      if (day) {
        times.add(day)
      }
    }

    if (
      src &&
      (tag === 'video' ||
        (tag === 'source' && ancestor(node, 'video')) ||
        (tag === 'img' && /\.gif$/i.test(new URL(src).pathname)))
    ) {
      media.add(src)
    }

    if (tag !== 'a' && !heading(node)) {
      continue
    }

    const parent = ancestor(node, 'article')
    const section = elements(node)
    const headline = section.find(heading)
    const anchor = section.find((n) => n.tagName === 'a') ?? ancestor(node, 'a')

    if (tag === 'a' && headline) {
      continue
    }

    // Tie a plain heading to a sibling "Visit" only if the article has
    // one destination. Several different links need individual review.
    const { targets, date } = summary(parent ?? anchor ?? node)
    const url = anchor
      ? address(attr(anchor, 'href'), page)
      : targets.size === 1
        ? [...targets][0]
        : undefined
    const title = label(headline ?? node)

    if (!title || (anchor && !url)) {
      continue
    }

    entries.set(title + '\n' + (url ?? ''), { title, ...(url && { url }), ...(date && { date }) })
  }

  return {
    page,
    entries: [...entries.values()],
    media: [...media],
    images: [...images.values()],
    dates: { published: [...published], updated: [...updated], unlinked: [...times] },
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    if (process.argv.length !== 3 || process.stdin.isTTY) {
      throw new Error('Pipe public HTML into npm run --silent catalogue -- PUBLIC_PAGE_URL')
    }

    const chunks: Buffer[] = []
    let bytes = 0

    for await (const chunk of process.stdin) {
      bytes += chunk.length
      if (bytes > 12 * 1024 * 1024) {
        throw new Error('Use an HTML page under 12 MiB or inspect it manually.')
      }

      chunks.push(chunk)
    }

    const page = catalogue(process.argv[2], Buffer.concat(chunks).toString('utf8'))

    console.log(JSON.stringify(page, null, 2))
    if (!page.entries.length) {
      console.warn('No headings or links in the HTML. Inspect the rendered page manually.')
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Catalogue read failed.')
    process.exitCode = 1
  }
}
