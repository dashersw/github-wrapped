import {
  createCanvas,
  loadImage,
  type Canvas,
  type Image,
  type SKRSContext2D,
} from '@napi-rs/canvas'
import { spawnSync } from 'node:child_process'
import { realpathSync, statSync } from 'node:fs'

type Interval = { start?: number; duration: number; maxEdge?: number }

const fps = 30

/**
 * Extract a short interval once, without the soundtrack or any frame files.
 * Keep compressed frames. Only the current image lives on the reusable canvas.
 * Draw the result immediately before asking this clip for any other frame.
 */
export async function footage(file: string, { start = 0, duration, maxEdge = 1280 }: Interval) {
  if (
    !Number.isFinite(start) ||
    start < 0 ||
    !Number.isFinite(duration) ||
    duration < 1 / fps ||
    duration > 30 ||
    !Number.isSafeInteger(maxEdge) ||
    maxEdge < 2 ||
    maxEdge > 3840
  ) {
    throw new Error('Choose a finite, nonnegative start, up to 30 seconds and a valid pixel limit.')
  }

  const count = Math.ceil(duration * fps - 1e-8)
  // Honor the display aspect ratio, including anamorphic sources. Limit the
  // longer edge, avoid upscaling small originals and keep square pixels.
  const scale = `scale=w='min(iw,${maxEdge})':h='min(ih,${maxEdge})':force_original_aspect_ratio=decrease`
  const filters = ['setpts=PTS-STARTPTS', 'fps=' + fps, 'scale=round(ih*dar):ih', 'setsar=1', scale]
  let local: string

  try {
    local = realpathSync(file)
    if (!statSync(local).isFile()) {
      throw new Error()
    }
  } catch {
    throw new Error('Provide a readable local video or GIF file.')
  }

  const result = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-threads',
      '2',
      '-filter_threads',
      '1',
      '-ss',
      String(start),
      '-protocol_whitelist',
      'file,pipe',
      '-i',
      local,
      '-map',
      '0:v:0',
      '-an',
      '-sn',
      '-dn',
      '-map_metadata',
      '-1',
      '-vf',
      filters.join(','),
      '-frames:v',
      String(count),
      '-threads',
      '2',
      '-c:v',
      'png',
      '-pred',
      'sub',
      '-compression_level',
      '1',
      '-pix_fmt',
      'rgba',
      '-f',
      'image2pipe',
      'pipe:1',
    ],
    { maxBuffer: 192 * 1024 * 1024, timeout: 90000 },
  )

  if (result.status !== 0) {
    throw new Error(
      'FFmpeg could not decode the footage. Check the source, shorten the interval or reduce maxEdge.',
    )
  }

  const bytes = result.stdout

  const packets: Buffer[] = []
  let begin = 0

  // Each image has an eight-byte signature and length-prefixed PNG chunks.
  // Read their declared lengths so an IEND sequence in image data is harmless.
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const type = bytes.toString('ascii', offset + 4, offset + 8)

    offset += 12 + bytes.readUInt32BE(offset)

    if (type === 'IEND' && offset <= bytes.length) {
      packets.push(bytes.subarray(begin, offset))
      begin = offset
      offset += 8
    }
  }

  if (packets.length !== count || begin !== bytes.length) {
    throw new Error(
      `The clip has ${packets.length} of ${count} requested frames. Choose a shorter interval.`,
    )
  }

  const first = await loadImage(packets[0])
  const canvas = createCanvas(first.width, first.height)
  const context = canvas.getContext('2d')

  context.drawImage(first, 0, 0)
  let painted = 0
  let decoding = false

  return {
    frames: count,
    width: canvas.width,
    height: canvas.height,
    async frame(index: number) {
      if (!Number.isSafeInteger(index) || index < 0 || index >= count) {
        throw new Error(`Use a clip frame from 0 to ${count - 1}.`)
      }

      if (decoding) {
        throw new Error('Draw each clip frame before requesting the next.')
      }

      if (painted !== index) {
        decoding = true
        try {
          const image = await loadImage(packets[index])

          context.clearRect(0, 0, canvas.width, canvas.height)
          context.drawImage(image, 0, 0)
          painted = index
        } finally {
          decoding = false
        }
      }

      return canvas
    },
  }
}

type Box = { x: number; y: number; width: number; height: number }

type Anchor = { x?: number; y?: number }

type Focus = Anchor & { zoom?: number }

function validate(image: Image | Canvas, box: Box, x: number, y: number) {
  const { width, height } = image

  if (
    ![width, height, box.x, box.y, box.width, box.height, x, y].every(Number.isFinite) ||
    Math.min(width, height, box.width, box.height) <= 0 ||
    Math.min(x, y) < 0 ||
    Math.max(x, y) > 1
  ) {
    throw new Error('Use a positive image and box, and a focus or anchor within 0–1.')
  }
}

/**
 * Keep the entire screen or document in view. The anchor distributes
 * unused room within the box. Leave the surrounding artwork untouched.
 * The returned locator follows the same source convention as cover().
 */
export function contain(
  ctx: SKRSContext2D,
  image: Image | Canvas,
  box: Box,
  { x = 0.5, y = 0.5 }: Anchor = {},
) {
  validate(image, box, x, y)

  const scale = Math.min(box.width / image.width, box.height / image.height)
  const width = image.width * scale
  const height = image.height * scale
  const left = box.x + (box.width - width) * x
  const top = box.y + (box.height - height) * y

  if (![width, height, left, top].every(Number.isFinite) || Math.min(width, height) <= 0) {
    throw new Error('The requested scale is outside the drawable range.')
  }

  ctx.drawImage(image, left, top, width, height)

  return (u: number, v: number) => ({
    x: left + u * width,
    y: top + v * height,
    visible: u >= 0 && u <= 1 && v >= 0 && v <= 1,
  })
}

/**
 * Fill a box without distorting the source. Focus and subject points use
 * normalized source coordinates. Draw callouts in the same canvas transform.
 */
export function cover(ctx: SKRSContext2D, image: Image | Canvas, box: Box, focus: Focus = {}) {
  const { width: w, height: h } = image
  const { x = 0.5, y = 0.5, zoom = 1 } = focus
  const { width, height } = box

  validate(image, box, x, y)
  if (!Number.isFinite(zoom) || zoom < 1) {
    throw new Error('Use a zoom of at least one.')
  }

  const scale = Math.max(width / w, height / h) * zoom

  if (!Number.isFinite(scale)) {
    throw new Error('The requested scale is outside the drawable range.')
  }

  const sw = width / scale
  const sh = height / scale
  const left = Math.max(0, Math.min(w - sw, x * w - sw / 2))
  const top = Math.max(0, Math.min(h - sh, y * h - sh / 2))

  ctx.drawImage(image, left, top, sw, sh, box.x, box.y, width, height)

  return (u: number, v: number) => ({
    x: box.x + (u * w - left) * scale,
    y: box.y + (v * h - top) * scale,
    visible: u * w >= left && u * w <= left + sw && v * h >= top && v * h <= top + sh,
  })
}
