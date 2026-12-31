import { createCanvas, loadImage, type Image, type Canvas } from '@napi-rs/canvas'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { face } from './faces.ts'
import { contain } from './footage.ts'
import { attachment as attached } from './media.ts'
import { drawText } from './typography.ts'

interface Lead {
  repository: string
  fork?: boolean
  latestAuthorExample?: unknown
  media?: string[]
}

const photo = /\.(?:png|jpe?g|webp|avif)$/i
const movie = /\.(?:gif|mp4|mov|m4v|webm)$/i

// An inventory is just data. Validate the public path again even for a
// previously saved file. Do not follow links to more pages, LFS or embeds.
function pinned(repo: string, value: string) {
  const prefix = 'https://raw.githubusercontent.com/' + repo + '/'

  if (
    !value.startsWith(prefix) ||
    value.length > 1400 ||
    !(photo.test(value) || movie.test(value))
  ) {
    return false
  }

  const [sha, ...path] = value.slice(prefix.length).split('/')

  if (!/^[a-f0-9]{40}$/i.test(sha)) {
    return false
  }

  try {
    return (
      path.length > 0 &&
      path.every((part) => {
        const name = decodeURIComponent(part)

        return (
          name !== '' &&
          name !== '.' &&
          name !== '..' &&
          !/[\\/?:#\p{Cc}\p{Cf}]/u.test(name) &&
          encodeURIComponent(name) === part
        )
      })
    )
  } catch {
    return false
  }
}

// Give each active source a turn before one extensive gallery fills the sheet.
export function selectMedia(leads: Lead[], limit = 36) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 96) {
    throw new Error('Choose a limit from 1 to 96.')
  }

  const seen = new Set<string>()
  const rows = leads.flatMap((lead) => {
    const id =
      typeof lead?.repository !== 'string'
        ? undefined
        : lead.repository.match(/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)$/)?.[1]

    if (
      !id ||
      /\/\.{1,2}$/.test(id) ||
      lead.fork ||
      !lead.latestAuthorExample ||
      !Array.isArray(lead.media)
    ) {
      return []
    }

    const sources = lead.media
      .filter((url) => {
        if (typeof url !== 'string' || seen.has(url) || !(attached.test(url) || pinned(id, url))) {
          return false
        }

        seen.add(url)

        return true
      })
      .sort((a, b) => Number(photo.test(a)) - Number(photo.test(b)))

    return [sources.map((source) => ({ repository: lead.repository, source }))]
  })
  const items: { repository: string; source: string }[] = []

  const max = rows.reduce((largest, row) => Math.max(largest, row.length), 0)

  for (let j = 0; j < max; j++) {
    for (const row of rows) {
      if (row[j]) {
        items.push(row[j])
      }

      if (items.length === limit) {
        return items
      }
    }
  }

  return items
}

const megabyte = 1024 * 1024
const itemLimit = 32 * megabyte
const groupLimit = 128 * megabyte

// Follow only the attachment service's temporary GitHub storage destination.
// Neither credentials nor a signed Location belong in the index or console.
async function download(source: string, cap: number, request: typeof fetch) {
  const options = {
    redirect: 'manual',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(20000),
  } as const
  let r = await request(source, options)

  if (attached.test(source) && r.status === 302) {
    await r.body?.cancel()
    const url = new URL(r.headers.get('location') ?? '')

    if (
      url.protocol !== 'https:' ||
      url.port ||
      url.username ||
      url.password ||
      !/^github-production-user-asset-[a-f0-9]+\.s3\.amazonaws\.com$/.test(url.hostname)
    ) {
      return
    }

    r = await request(url, options)
  }

  if (r.status !== 200 || !r.body || Number(r.headers.get('content-length')) > cap) {
    await r.body?.cancel()

    return
  }

  const chunks: Buffer[] = []
  let size = 0

  for await (const part of r.body) {
    size += part.length
    if (size > cap) {
      return
    }

    chunks.push(Buffer.from(part))
  }

  const bytes = Buffer.concat(chunks)
  const ext = kind(bytes)

  if (ext) {
    return { bytes, ext } as const
  }
}

function kind(b: Buffer): keyof typeof demux | undefined {
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return 'png'
  }

  if (b.subarray(0, 3).toString('hex') === 'ffd8ff') {
    return 'jpg'
  }

  if (/^GIF8[79]a$/.test(b.toString('latin1', 0, 6))) {
    return 'gif'
  }

  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    return 'webp'
  }

  if (b.toString('latin1', 4, 8) === 'ftyp') {
    const brand = b.toString('latin1', 8, 12)

    if (['avif', 'avis'].includes(brand)) {
      return 'avif'
    }

    return brand === 'qt  ' ? 'mov' : 'mp4'
  }

  if (b.subarray(0, 4).toString('hex') === '1a45dfa3') {
    return 'webm'
  }
}

type Item = ReturnType<typeof selectMedia>[number] & { file: string }

// Only memory and public network access, with a replaceable transport for
// offline tests. Hand off unmodified bytes in the original selection order.
export async function* collectMedia(leads: Lead[], limit?: number, request: typeof fetch = fetch) {
  const candidates = selectMedia(leads, limit)
  let remaining = groupLimit

  for (let i = 0; i < candidates.length && remaining > 0; i += 3) {
    const files = await Promise.all(
      candidates
        .slice(i, i + 3)
        .map((link) =>
          download(link.source, Math.min(itemLimit, remaining), request).catch(() => undefined),
        ),
    )

    for (const [j, file] of files.entries()) {
      if (!file || file.bytes.length > remaining) {
        continue
      }

      const item = {
        ...candidates[i + j],
        file: String(i + j + 1).padStart(3, '0') + '.' + file.ext,
      }

      remaining -= file.bytes.length
      yield { item, ...file }
    }
  }
}

const demux = {
  jpg: 'jpeg_pipe',
  png: 'png_pipe',
  gif: 'gif',
  webp: 'webp_pipe',
  mp4: 'mov',
  mov: 'mov',
  avif: 'mov',
  webm: 'matroska',
} as const

async function preview(file: string, ext: keyof typeof demux) {
  // Some FFmpeg builds skip animated WebP. Decode the cover directly for
  // extended WebP containers after checking their declared dimensions.
  if (ext === 'webp') {
    const b = readFileSync(file)

    if (b.length >= 30 && b.toString('latin1', 12, 16) === 'VP8X') {
      const pixels = (1 + b.readUIntLE(24, 3)) * (1 + b.readUIntLE(27, 3))

      if (pixels > 32000000) {
        return
      }

      const cover = await loadImage(b)
      const small = createCanvas(432, 268)

      contain(small.getContext('2d'), cover, { x: 0, y: 0, width: 432, height: 268 })

      return small
    }
  }

  // Select a representative opening frame even when a movie begins on black.
  const scale = 'scale=432:268:force_original_aspect_ratio=decrease'
  const filters = movie.test(file) ? scale + ',fps=3,thumbnail=9' : scale
  const r = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-threads',
      '1',
      '-filter_threads',
      '1',
      '-protocol_whitelist',
      'file,pipe',
      '-max_pixels',
      '32000000',
      '-f',
      demux[ext],
      '-i',
      resolve(file),
      '-map',
      '0:v:0',
      '-an',
      '-sn',
      '-dn',
      '-frames:v',
      '1',
      '-vf',
      filters,
      '-threads',
      '1',
      '-c:v',
      'png',
      '-f',
      'image2pipe',
      'pipe:1',
    ],
    { timeout: 12000, maxBuffer: 2 * megabyte },
  )

  if (r.status === 0 && r.stdout.length) {
    return loadImage(r.stdout)
  }
}

interface Contact {
  item: Item
  image?: Image | Canvas
}

function page(frames: Contact[]) {
  const c = createCanvas(1392, Math.ceil(frames.length / 3) * 356 + 16)
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#191718'
  ctx.fillRect(0, 0, c.width, c.height)

  for (const [i, { item, image }] of frames.entries()) {
    const x = (i % 3) * 464 + 16
    const y = Math.floor(i / 3) * 356 + 16
    const video = movie.test(item.file)
    const size = 21
    const color = video ? '#deff4f' : '#fcabc5'

    ctx.fillStyle = '#2d2a2a'
    ctx.fillRect(x, y, 432, 268)
    const font = face('interTight')

    if (image) {
      contain(ctx, image, { x, y, width: 432, height: 268 })
    } else {
      drawText(ctx, 'Inspect original', x + 216, y + 132, {
        face: font,
        size,
        color,
        align: 'center',
      })
    }

    drawText(ctx, item.file, x, y + 303, { face: face('spaceMono'), size, color })
    drawText(ctx, item.repository.split('/').at(-1)!, x + 432, y + 303, {
      face: font,
      size: 24,
      maxWidth: 267,
      color: '#fff5da',
      align: 'right',
    })
  }

  return c.toBuffer('image/jpeg', 93)
}

export async function makeContact(
  leads: Lead[],
  folder: string,
  limit?: number,
  request: typeof fetch = fetch,
) {
  const count = selectMedia(leads, limit).length

  if (!count) {
    throw new Error('No matching images or clips. Try discover --media and check the year.')
  }

  mkdirSync(folder, { mode: 0o700 })
  const write = (file: string, b: Buffer | string) =>
    writeFileSync(join(folder, file), b, { mode: 0o600, flag: 'wx' })
  const items: Item[] = []
  const frames: Contact[] = []
  let size = 0
  let pages = 0

  function flush() {
    pages++
    write('sheet-' + String(pages).padStart(2, '0') + '.jpg', page(frames))
    frames.length = 0
  }

  for await (const { item, bytes, ext } of collectMedia(leads, limit, request)) {
    write(item.file, bytes)
    size += bytes.length
    items.push(item)
    const image = await preview(join(folder, item.file), ext).catch(() => undefined)

    frames.push({ item, image })
    if (frames.length === 12) {
      flush()
    }
  }

  if (frames.length) {
    flush()
  }

  write('index.json', JSON.stringify(items, null, 2) + '\n')

  return { items, pages, skipped: count - items.length, bytes: size }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const { values } = parseArgs({
      options: { from: { type: 'string' }, out: { type: 'string' }, limit: { type: 'string' } },
    })
    const { leads } = JSON.parse(readFileSync(values.from ?? 'public-leads.json', 'utf8')) as {
      leads: Lead[]
    }
    const out = values.out ?? 'media'

    if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0) {
      throw new Error('Install FFmpeg first.')
    }

    const result = await makeContact(
      leads,
      out,
      values.limit === undefined ? 36 : Number(values.limit),
    )

    console.log(
      `Collected ${result.items.length} public candidates on ${result.pages} sheets. Skipped ${result.skipped}.`,
    )
    if (!result.items.length) {
      throw new Error()
    }

    console.log(
      'Open the sheets and originals. Verify the subject, date, permission and privacy before using anything.',
    )
  } catch {
    console.error(
      'Check FFmpeg, the discover --media inventory, a new output directory, a limit of 1–96 and public network access.',
    )
    process.exitCode = 1
  }
}
