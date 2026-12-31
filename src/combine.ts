import { execFileSync } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

interface Stream {
  codec_type: string
  width?: number
  height?: number
  duration?: string
  nb_frames?: string
}

export function probe(file: string): Stream[] {
  return JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', resolve(file)], {
      encoding: 'utf8',
    }),
  ).streams
}

export function combine(output: string, inputs: string[]) {
  if (!output || inputs.length < 2) {
    throw new Error('Usage: npm run combine -- full.mp4 first.mp4 second.mp4 [...]')
  }

  if (existsSync(output)) {
    throw new Error('Output already exists. Choose a new filename.')
  }

  const args = ['-n', '-loglevel', 'error']
  const filters = []
  const links = []
  let duration = 0
  const clips = inputs
    .map((real) => realpathSync(real))
    .map((path) => {
      const streams = probe(path)
      const video = streams.find((s) => s.codec_type === 'video')

      if (
        !video ||
        video.width !== 1080 ||
        video.height !== 1920 ||
        !(Number(video.duration) > 0)
      ) {
        throw new Error('Expected portrait 1080x1920 reels with a known duration.')
      }

      return {
        path,
        seconds: Number(video.duration),
        audio: streams.some((s) => s.codec_type === 'audio'),
      }
    })
  const audio = clips.some((c) => c.audio)

  for (const [i, c] of clips.entries()) {
    args.push('-i', c.path)
    duration += c.seconds
    filters.push(`[${i}:v:0]setpts=PTS-STARTPTS,fps=30,setsar=1[v${i}]`)
    links.push(`[v${i}]`)
    if (audio) {
      const track = c.audio
        ? `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,apad`
        : 'anullsrc=r=48000:cl=stereo'

      filters.push(`${track},atrim=duration=${c.seconds},asetpts=PTS-STARTPTS[a${i}]`)
      links.push(`[a${i}]`)
    }
  }

  filters.push(
    `${links.join('')}concat=n=${clips.length}:v=1:a=${Number(audio)}[video]${audio ? '[audio]' : ''}`,
  )
  args.push('-filter_complex', filters.join(';'), '-map', '[video]')
  if (audio) {
    args.push('-map', '[audio]', '-c:a', 'aac', '-b:a', '256k')
  }

  execFileSync(
    'ffmpeg',
    [
      ...args,
      '-map_metadata',
      '-1',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-threads',
      '4',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      resolve(output),
    ],
    { stdio: 'inherit' },
  )
  const result = probe(output)

  if (
    result.length !== 1 + Number(audio) ||
    result.some((s) => !(Math.abs(Number(s.duration) - duration) < 0.06))
  ) {
    throw new Error('Unexpected combined output duration or track count.')
  }

  console.log(`Created ${output} (${duration} seconds)`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  combine(process.argv[2], process.argv.slice(3))
}
