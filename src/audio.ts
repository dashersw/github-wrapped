import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { probe } from './combine.ts'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const rate = 12000
const second = rate * 2
const halfSecond = second / 2

export function checkScore(samples: Int16Array, reel: number) {
  // Ignore stray clicks and near-silence while leaving room for pickups and decay.
  const audible = (part: Int16Array) => {
    let active = 0

    for (const sample of part) {
      if (Math.abs(sample) > 32 && ++active >= second / 20) {
        return true
      }
    }

    return false
  }

  if (samples.length < 29.9 * second) {
    throw new Error('Supply a full 30-second score for reel ' + reel + '.')
  }

  if (!audible(samples.subarray(0, second * 2)) || !audible(samples.subarray(-second * 2))) {
    throw new Error('Check the silent opening or ending of the score for reel ' + reel + '.')
  }

  for (let start = 2; start <= 24; start += 2) {
    if (!audible(samples.subarray(second * start, second * (start + 4)))) {
      throw new Error('Check the extended silence in the score for reel ' + reel + '.')
    }
  }

  checkMono(samples, reel)
}

// Compare mean channel power with the power of (L + R) / 2. Uncorrelated
// channels or a hard pan cost about 3 dB. A polarity reversal can erase a mix.
function checkMono(samples: Int16Array, reel: number) {
  const blocks = []
  let stereo = 0
  let mono = 0

  for (let start = 0; start < samples.length; start += halfSecond) {
    let power = 0
    let folded = 0
    const end = Math.min(start + halfSecond, samples.length)

    for (let i = start; i + 1 < end; i += 2) {
      const left = samples[i]
      const right = samples[i + 1]

      power += left ** 2 + right ** 2
      folded += (left + right) ** 2 / 2
    }

    stereo += power
    mono += folded
    if (end - start === halfSecond) {
      blocks.push({ power, folded })
    }
  }

  const loss = (power: number, folded: number) => 10 * Math.log10(power / folded)
  const reject = (db: number, where: string) => {
    const drop = Number.isFinite(db) ? db.toFixed(1) + ' dB' : 'complete'

    throw new Error(
      'Reel ' +
        reel +
        ' has ' +
        drop +
        ' mono cancellation ' +
        where +
        '. Check stereo polarity and audition the downmix or replace the score.',
    )
  }

  const totalLoss = loss(stereo, mono)

  if (totalLoss >= 6) {
    reject(totalLoss, 'across the mix')
  }

  // Also catch a collapsed phrase inside an otherwise intact mix. Exclude
  // quiet tails below 1% of average power and isolated stereo effects.
  let run = 0
  let sum = 0
  let downmix = 0

  for (const [i, { power, folded }] of blocks.entries()) {
    if (power < (stereo / blocks.length) * 0.01 || loss(power, folded) < 6) {
      run = sum = downmix = 0
      continue
    }

    sum += power
    downmix += folded
    if (++run === 4) {
      reject(loss(sum, downmix), 'at ' + (i - 3) / 2 + '–' + (i + 1) / 2 + 's')
    }
  }
}

// Inspect the exact first 30 seconds both before encoding and after AAC muxing.
export function checkScoreFile(path: string, reel: number) {
  const data = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      resolve(path),
      '-map',
      '0:a:0',
      '-t',
      '30',
      '-ac',
      '2',
      '-ar',
      String(rate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 2 * 1024 * 1024 },
  )

  checkScore(new Int16Array(data.buffer, data.byteOffset, data.length / 2), reel)

  return data
}

export function requireMusic(
  tracks: (string | undefined)[],
  series = false,
  {
    optional = false,
    review,
  }: { optional?: boolean; review?: (pcm: Int16Array, reel: number) => void } = {},
) {
  const seen = new Set<string>()
  const problems: string[] = []

  for (const [i, path] of tracks.entries()) {
    if (!path) {
      if (!optional) {
        problems.push('Missing soundtrack for reel ' + (i + 1) + '.')
      }

      continue
    }

    if (!probe(path).some((stream) => stream.codec_type === 'audio')) {
      problems.push('No audio stream for reel ' + (i + 1) + '.')
      continue
    }

    try {
      const data = series ? checkScoreFile(path, i + 1) : readFileSync(path)
      const digest = createHash('sha256').update(data).digest('hex')

      if (seen.has(digest)) {
        problems.push('Use a distinct soundtrack for reel ' + (i + 1) + '.')
      }

      seen.add(digest)
      if (series && review) {
        review(new Int16Array(data.buffer, data.byteOffset, data.length / 2), i + 1)
      }
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }

  if (problems.length) {
    throw new Error(problems.join('\n'))
  }
}
