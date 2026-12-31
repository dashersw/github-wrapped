// Public research leads only. Do not fetch addresses or run Markdown.
const directories = {
  screenshots: 'screenshots',
  docs: 'docs',
  examplesInDocs: 'docs/screenshots',
  docAssets: 'docs/assets',
  docMedia: 'docs/media',
  docImages: 'docs/images',
}

export type MediaFolders = Partial<
  Record<keyof typeof directories, { entries?: { name: string; type: string }[] | null } | null>
>

export const mediaQuery = Object.entries(directories)
  .map(
    ([field, path]) =>
      field + ':object(expression:"HEAD:' + path + '"){... on Tree{entries{name type}}}',
  )
  .join('\n')

const asset = /\.(?:png|jpe?g|gif|webp|avif|mp4|mov|webm|m4v)$/i

export const attachment =
  /^https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

// Resolve against a public GitHub repository and immutable commit, never a
// base URL from the README. Keep each filename inside its own path segment.
export function mediaLinks(
  repository: string,
  commit: string | undefined,
  markdown: string | null | undefined,
  folders: MediaFolders,
) {
  const match = repository.match(/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)$/)

  if (!match || /\/\.{1,2}$/.test(repository) || !commit || !/^[0-9a-f]{40}$/i.test(commit)) {
    return []
  }

  const root = 'https://raw.githubusercontent.com/' + match[1] + '/' + commit + '/'
  const links = new Set<string>()

  function add(path: string) {
    if (links.size >= 48 || path.length > 800 || !asset.test(path)) {
      return
    }

    const names = path.split('/')

    if (
      names.some(
        (part) =>
          !part || part === '.' || part === '..' || /[\\/:?#\p{Cc}\p{Cf}\p{Cs}]/u.test(part),
      )
    ) {
      return
    }

    links.add(root + names.map(encodeURIComponent).join('/'))
  }

  let fence = ''
  const source = (markdown ?? '')
    .slice(0, 128000)
    .replace(/<!--[\s\S]*?(?:-->|$)/gu, '')
    .split('\n')
    .filter((line) => {
      const marker = line.match(/^ {0,3}(\x60{3,}|~{3,})/)?.[1]

      if (fence) {
        if (marker?.startsWith(fence) && marker === line.trim()) {
          fence = ''
        }

        return false
      }

      fence = marker ?? ''

      return !fence
    })
    .join('\n')
    .replace(/\x60[^\x60\n]*\x60/g, '')
  const candidates =
    /(?:\]\(\s*<?|(?:src|poster)\s*=\s*["'])([^"'<>\n)]+)|https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9-]+/gi

  for (const [full, raw] of source.matchAll(candidates)) {
    const value = (raw ?? full).trim()

    if (attachment.test(value)) {
      links.add(value)
    } else if (raw && !/^(?:\/\/|[a-z]+:)/i.test(value)) {
      try {
        add(
          decodeURIComponent(
            value
              .replace(/^(?:\.\/|\/)/, '')
              .split(/[?#]/)[0]
              .trim(),
          ),
        )
      } catch {
        // Ignore malformed URL components in prose.
      }
    }
  }

  for (const key of Object.keys(directories) as (keyof typeof directories)[]) {
    for (const { name, type } of folders[key]?.entries ?? []) {
      if (type === 'blob' && !name.includes('/')) {
        add(directories[key] + '/' + name)
      }
    }
  }

  // Keep the research file usable in repositories with large galleries.
  return [...links].slice(0, 48)
}
