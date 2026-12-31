import { pathToFileURL } from 'node:url'
import { checkScoreFile, rate } from './audio.ts'
import { fps, frames } from './series.ts'

// Log energy in three bands every 10 ms. A high hat can register over a held bass.
function levels(stereo: Int16Array) {
  const block = rate / 100
  const bands: number[][] = []
  const bass = 1 - Math.exp((-2 * Math.PI * 160) / rate)
  const treble = 1 - Math.exp((-2 * Math.PI * 1800) / rate)
  let low = 0
  let body = 0

  for (let i = 0; i + block * 2 <= stereo.length; i += block * 2) {
    const energy = [0, 0, 0]

    for (let j = i; j < i + block * 2; j += 2) {
      const mono = (stereo[j] + stereo[j + 1]) / 65536

      low += bass * (mono - low)
      body += treble * (mono - body)
      energy[0] += low * low
      energy[1] += (body - low) ** 2
      energy[2] += (mono - body) ** 2
    }

    bands.push(energy.map((x) => Math.log1p(100 * Math.sqrt(x / block))))
  }

  return bands
}

function changes(bands: number[][]) {
  return bands.map((level, i) =>
    level.reduce((rise, x, b) => rise + Math.max(0, x - (bands[i - 1]?.[b] ?? 0)), 0),
  )
}

// Sample once before rendering. An arbitrary seek or a poster proof must
// see the same decay as sequential playback at 30 fps.
export function envelope(stereo: Int16Array) {
  const bands = levels(stereo.subarray(0, (frames * rate * 2) / fps))
  const onsets = changes(bands)
  const times = Array.from({ length: frames }, (_, i) => Math.ceil((i * 100) / fps))
  const trace = (input: number[], release: number) => {
    const maximum = Math.max(0.001, ...input)
    let current = 0

    return times.map((from, i) => {
      const to = times[i + 1] ?? Math.round((frames * 100) / fps)
      const peak = Math.max(0, ...input.slice(from, to))

      current = Math.max(peak / maximum, current * release)

      return current
    })
  }

  const bass = trace(
    bands.map((b) => b[0]),
    0.8,
  )
  const middle = trace(
    bands.map((b) => b[1]),
    0.76,
  )
  const treble = trace(
    bands.map((b) => b[2]),
    0.69,
  )
  const attack = trace(onsets, 0.7)

  return (frame: number) => {
    if (!Number.isInteger(frame)) {
      throw new Error('Sample the score at an integer frame.')
    }

    return {
      bass: bass[frame] ?? 0,
      middle: middle[frame] ?? 0,
      treble: treble[frame] ?? 0,
      attack: attack[frame] ?? 0,
    }
  }
}

export function scoreMotion(path: string, reel = 1) {
  const data = checkScoreFile(path, reel)

  return envelope(new Int16Array(data.buffer, data.byteOffset, data.length / 2))
}

// Approximate audible attacks, including quieter entrances after a break.
// The end of a phrase and the right place to cut still need an ear.
function attacks(bands: number[][]) {
  const rises = changes(bands)

  // Group adjacent attacks into one event. Leave room around each landmark.
  const peaks = rises
    .map((rise, i) => ({
      frame: Math.round((i * fps) / 100),
      strength: rise + (rises[i + 1] ?? 0) * 0.6,
    }))
    .filter((p) => p.frame < frames && p.strength > 0.3)
    .sort((a, b) => b.strength - a.strength)
  const chosen: number[] = []

  for (const { frame } of peaks) {
    if (chosen.every((at) => Math.abs(at - frame) >= Math.ceil(fps * 0.35))) {
      chosen.push(frame)
    }

    if (chosen.length === 24) {
      break
    }
  }

  return chosen.sort((a, b) => a - b)
}

export function accents(stereo: Int16Array) {
  return attacks(levels(stereo))
}

// Several short gaps can leave most of the opening empty while passing
// the long-silence check. Measure both channels so panning is harmless.
function quietOpening(stereo: Int16Array) {
  const width = (2 * rate) / 100

  if (stereo.length < width * 800) {
    return
  }

  const power = stereo.reduce((sum, x) => sum + x * x, 0) / stereo.length
  const gate = Math.min(256 ** 2, power * 0.0036)
  let run = 0
  let count = 0
  let total = 0

  for (let i = 0; i <= 800; i++) {
    let sum = 0

    for (let j = i * width; j < (i + 1) * width && i < 800; j++) {
      sum += stereo[j] ** 2
    }

    if (i < 800 && sum / width < gate) {
      run++
    } else {
      if (run >= 45) {
        count++
        total += run
      }

      run = 0
    }
  }

  if (count >= 3 && total >= 300) {
    return `${count} gaps occupy ${(total / 100).toFixed(1)}s of the first 8s. Listen for an empty opening.`
  }
}

// Compare a passage with delayed copies. Normalize each band by
// its own variance so a repeated kick alone can't hide a changing arrangement.
function repetition(bands: number[][], length: number, step: number, firstLag: number, cycles = 3) {
  let best = 0.9
  let hint: string | undefined

  for (let start = 0; start + length <= bands.length; start += step) {
    const window = bands.slice(start, start + length)
    const variance = [0, 1, 2].map((k) => {
      const mean = window.reduce((sum, x) => sum + x[k], 0) / length

      return window.reduce((sum, x) => sum + (x[k] - mean) ** 2, 0) / length
    })

    if (variance.some((v) => v < 0.01)) {
      continue
    }

    // At least three cycles. A strong match is a cue to listen, not proof
    // of a loop. The music may intentionally repeat a rhythmic figure.
    for (let lag = firstLag; lag * cycles <= length; lag++) {
      const error = [0, 0, 0]

      for (let i = lag; i < length; i++) {
        for (let k = 0; k < error.length; k++) {
          error[k] += (window[i][k] - window[i - lag][k]) ** 2
        }
      }

      const difference = error.reduce((sum, x, k) => sum + x / variance[k], 0)
      const similarity = 1 - difference / (2 * error.length * (length - lag))

      if (similarity > best) {
        best = similarity
        hint = `Energy follows a similar pattern every ${lag / 100}s from ${start / 100}–${(start + length) / 100}s. Listen for a repeated loop.`
      }
    }
  }

  return hint
}

// An otherwise identical phrase can have small variations on the attacks.
// Compare the 50 ms envelope, requiring four cycles across most of the reel.
// Leave the original 10 ms measurements intact for locating musical accents.
function repeatedPhrase(bands: number[][]) {
  const envelope = bands.map((row, i) =>
    row.map(
      (v, k) =>
        ((bands[i - 2]?.[k] ?? v) +
          (bands[i - 1]?.[k] ?? v) +
          v +
          (bands[i + 1]?.[k] ?? v) +
          (bands[i + 2]?.[k] ?? v)) /
        5,
    ),
  )

  return repetition(envelope, 2100, 200, 100, 4)
}

export function audition(stereo: Int16Array) {
  const bands = levels(stereo)
  // Four bars at 120 BPM take eight seconds. A three-cycle comparison
  // needs nearly the whole film. Also try a window after the pickup.
  const short = 1400
  const loop =
    repetition(bands, short, 400, 60) ??
    repetition(bands, 2500, 100, Math.floor(short / 3) + 1) ??
    repeatedPhrase(bands)
  const listenFor = [quietOpening(stereo), loop].filter((s) => s !== undefined)

  return { frames: attacks(bands), listenFor }
}

// Keep arrangement advice separate from defects such as broken stereo.
// The same decoded samples feed the standalone report and the film proof.
export function reviewScore(stereo: Int16Array, reel: number) {
  for (const note of audition(stereo).listenFor) {
    console.warn(
      `Score review for reel ${reel}. ${note} Compare an alternate take by ear before export.`,
    )
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const tracks = process.argv.slice(2)

    if (!tracks.length) {
      throw new Error('Provide one or more local 30-second scores in playback order.')
    }

    const result = tracks.map((track, index) => {
      const data = checkScoreFile(track, index + 1)
      const pcm = new Int16Array(data.buffer, data.byteOffset, data.length / 2)
      const { frames: points, listenFor } = audition(pcm)

      return {
        reel: index + 1,
        frames: points,
        // Stay just before or on a boundary so the cue rounds up to this frame.
        seconds: points.map((f) => Math.floor((1000 * f) / fps) / 1000),
        listenFor,
      }
    })

    console.log(JSON.stringify(result))
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Score analysis failed.')
    process.exitCode = 1
  }
}
