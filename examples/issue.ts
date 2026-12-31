// A complete edit on the same clock, poster path and motion checks as a
// personal director. These films have fictional subjects and no soundtrack.
import type { Story } from '../src/director.ts'
import { sequence, type Shot } from '../src/sequence.ts'
import { afterglow } from './afterglow.ts'
import { airmail } from './airmail.ts'
import { birdcall } from './birdcall.ts'
import type { StudioFrame } from './imprint.ts'
import { nightLine } from './night-line.ts'
import { numbers } from './numbers.ts'
import { solo } from './solo.ts'
import { offHours, swish } from './swish.ts'

export default async function issue(story: Story) {
  const { year, handle } = story
  const [develop, post] = await Promise.all([afterglow(), airmail()])
  const shots: Shot[] = [
    {
      at: 2,
      product: 'Swish',
      layout: 'scoreboard',
      motion: 'rebound',
      draw: swish,
      poster: { t: 0.93 },
    },
    {
      at: 6.4,
      product: 'Solo',
      layout: 'console',
      motion: 'crossfade',
      draw: solo,
      poster: { t: 0.97 },
    },
    {
      at: 10.9,
      product: 'Birdcall',
      layout: 'spine',
      motion: 'perch',
      draw: birdcall,
      poster: { t: 0.96 },
    },
    {
      at: 15.6,
      product: 'Afterglow',
      layout: 'proof strip',
      motion: 'grade',
      draw: develop,
      poster: { t: 0.91 },
    },
    {
      at: 20.3,
      product: 'Airmail',
      layout: 'stamp',
      motion: 'postmark',
      draw: post,
      poster: { t: 0.96 },
    },
    {
      at: 24.8,
      product: 'Night Line',
      layout: 'ticket',
      motion: 'departure',
      draw: nightLine,
      poster: { t: 0.96 },
    },
  ]
  const count = shots.length
  const pad = (n: number) => String(n).padStart(2, '0')

  function numbered(
    draw: (frame: StudioFrame) => void | Promise<void>,
    index: number,
  ): Shot['draw'] {
    const page = pad(index + 1) + '  /  ' + pad(count)

    return (frame) => draw({ ...frame, imprint: { year, handle, count, index, page } })
  }

  return [
    sequence({
      title: 'Off hours',
      opening: numbered(offHours, -1),
      shots: shots.map((shot, i) => ({ ...shot, draw: numbered(shot.draw, i) })),
    }),
    numbers(story),
  ]
}
