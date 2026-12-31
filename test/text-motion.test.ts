import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas'
import { demo } from '../src/cards.ts'
import { face } from '../src/faces.ts'
import { directFilms, story, type Film } from '../src/director.ts'
import { productIndex } from '../src/series.ts'
import { render } from '../src/studio.ts'
import { checkRhythm, observeText, ShotMotion, type TrackText } from '../src/text-motion.ts'
import { drawText } from '../src/typography.ts'
import { describeComposition, endpointProblem, type Composition } from '../src/composition.ts'

type Draw = (ctx: SKRSContext2D, t: number, track: TrackText) => void

function check(paint: Draw, name = 'Example') {
  const canvas = createCanvas(1080, 1920)
  const capture = observeText(canvas)
  const ctx = canvas.getContext('2d')
  const shot = new ShotMotion()

  for (let frame = 0; frame <= 20; frame++) {
    ctx.reset()
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#111'
    ctx.font = '72px Arial'
    paint(ctx, frame / 20, capture.trackText)
    shot.add(frame, capture.finish())
  }

  return shot.check('Reel 1 cue 1', name)
}

test('rejects a fade to a new position, invisible travel and a one-frame jump', () => {
  for (const style of [
    'fade',
    'hidden',
    'skip',
    'barely',
    'transparent',
    'clip',
    'offscreen',
    'covered',
    'jump',
  ]) {
    assert.throws(
      () =>
        check((ctx, t) => {
          const moving = t > 0.3 && t < 0.7
          const x = t <= 0.3 ? 140 : t >= 0.7 ? 650 : 140 + ((t - 0.3) / 0.4) * 510

          if (moving) {
            if (style === 'skip') {
              return
            }

            if (style === 'hidden') {
              ctx.globalAlpha = 0
            } else if (style === 'barely') {
              ctx.globalAlpha = 0.05
            } else if (style === 'transparent') {
              ctx.fillStyle = 'rgba(0,0,0,0)'
            } else if (style === 'clip') {
              ctx.beginPath()
              ctx.rect(0, 0, 100, 100)
              ctx.clip()
            } else if (style === 'offscreen') {
              ctx.translate(0, -1100)
            } else if (style === 'fade') {
              ctx.globalAlpha = Math.abs(t - 0.5) * 5
            }
          }

          ctx.fillText(
            'Example',
            style === 'jump' || style === 'fade' ? (t < 0.5 ? 140 : 650) : x,
            700,
          )
          if (moving && style === 'covered') {
            ctx.fillStyle = '#fff'
            ctx.fillRect(0, 300, 1080, 750)
          }
        }),
      /Reel 1 cue 1 headline (disappears|needs continuous)/,
      style,
    )
  }
})

test('a panel matching the ink can erase lettering without changing the letter pixels', () => {
  for (const grouped of [false, true]) {
    for (const opacity of [1, 0.9, 0.18]) {
      const run = () =>
        check((ctx, t, track) => {
          const label = () => ctx.fillText('Example', 170 + 400 * t, 700)

          if (grouped) {
            track('headline', label)
          } else {
            label()
          }

          if (t === 0.45) {
            ctx.globalAlpha = opacity
            ctx.fillRect(25, 510, 1030, 295)
          }
        })

      if (opacity < 0.2) {
        assert.doesNotThrow(run)
      } else {
        assert.throws(run, /headline disappears and returns elsewhere near frame 10/)
      }
    }
  }
})

test('a calendar covering the first second of the caption is caught before the visible move', () => {
  const shot = new ShotMotion()
  const canvas = createCanvas(1080, 1920)
  const capture = observeText(canvas)
  const ctx = canvas.getContext('2d')

  for (let frame = 313; frame < 405; frame++) {
    ctx.reset()
    ctx.fillStyle = '#164832'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'white'
    ctx.font = '74px Arial'
    const t = (frame - 313) / 91

    capture.trackText('headline', () => ctx.fillText('Example', 260, 600 - 166 * t))
    capture.trackText('caption', () => ctx.fillText('A long streak', 260, 888 - 238 * t))
    ctx.fillStyle = '#faff88'
    ctx.fillRect(0, 794, 1080, 500)
    shot.add(frame, capture.finish())
  }

  const warnings: unknown[] = []

  shot.preview(undefined, (role, frame) => warnings.push([role, frame]))
  assert.deepEqual(warnings, [['caption', 313]])
  assert.throws(
    () => shot.check('Reel 1 cue 2'),
    /Reel 1 cue 2 caption loses much of a line at frame 313/,
  )
})

test('invisible portions of a line count even when the remaining ink has contrast', () => {
  for (const grouped of [true, false]) {
    assert.throws(
      () =>
        check((ctx, t, track) => {
          const y = 870 - 192 * t

          ctx.fillText('Example', 60 + 250 * t, 370)
          // The right half of the label is indistinguishable from the photo.
          ctx.fillRect(343, 560, 650, 540)
          const draw = () => {
            ctx.fillText('Photo caption', 153, y)
            if (grouped) {
              ctx.fillText('Second line', 120, y + 100)
            }
          }

          if (grouped) {
            track('caption', draw)
          } else {
            draw()
          }
        }),
      /caption loses much of a line at frame 0/,
    )
  }
})

test('one hidden line cannot borrow contrast from a different line in the same role', () => {
  assert.throws(
    () =>
      check((ctx, t, track) => {
        ctx.fillText('Example', 130 + 280 * t, 350)
        const x = 180 + 160 * t

        ctx.fillRect(0, 810, 1080, 130)
        track('caption', () => {
          ctx.fillText('Visible line', x, 730)
          ctx.fillText('Hidden line', x, 904)
        })
      }),
    /caption loses much of a line at frame 0/,
  )
})

test('a tightly tracked title cannot leak its spacing into the next line’s mask', () => {
  for (const attr of ['letterSpacing', 'wordSpacing'] as const) {
    assert.doesNotThrow(() =>
      check((ctx, t, track) => {
        track('headline', () => {
          ctx.save()
          ctx.font = '108px Arial'
          ctx[attr] = '-13px'
          ctx.fillText('A new line', 108 + 240 * t, 510)
          ctx.restore()
        })
        track('caption', () => {
          drawText(ctx, 'I turned taps into bass.', 540, 970 - 230 * t, {
            align: 'center',
            face: face('barlowBold'),
            size: 98,
            color: '#111',
          })
        })
      }),
    )
  }
})

test('the visible fill of a rotated label counts despite its shadow and decorative marks', () => {
  assert.doesNotThrow(() =>
    check((ctx, t, track) => {
      ctx.save()
      ctx.translate(416 + t * 315, 827)
      ctx.rotate(0.55 * t - 0.31)
      ctx.scale(0.8 + t * 0.26, 0.8 + t * 0.26)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.letterSpacing = '3px'
      ctx.wordSpacing = '4px'
      track('headline', () => {
        ctx.fillStyle = '#eee'
        ctx.fillText('Moving print', 4, 4)
        ctx.fillStyle = '#221811'
        ctx.fillText('Moving print', 0, 0)
      })
      ctx.restore()
      track('caption', () => ctx.fillText('Print studio', 145, 1250 - 263 * t))
      ctx.fillStyle = 'white'
      ctx.fillText('Background texture', 50, 450)
    }),
  )
})

test('a moving backing strip cannot stand in for the letters in a tracked role', () => {
  const strip =
    (mode: 'readable' | 'fixed' | 'erased' | 'transparent'): Draw =>
    (ctx, t, track) => {
      const x = 170 + 400 * t

      track('headline', () => {
        ctx.fillStyle = '#111'
        ctx.fillRect(10 + 260 * t, 500, 780, 300)
        ctx.fillStyle = '#fff'
        ctx.globalAlpha = mode === 'transparent' && t === 0.45 ? 0 : 1
        ctx.fillText('Example', mode === 'fixed' ? 350 : x, 700)
        ctx.globalAlpha = 1
      })
      if (t === 0.45) {
        // A foreground panel meets the backing strip, clear of the letters.
        ctx.fillStyle = '#111'
        ctx.fillRect(0, 0, 1080, 620)
        ctx.fillRect(0, 735, 1080, 400)
        if (mode === 'erased') {
          ctx.fillRect(0, 620, 1080, 115)
        }
      }
    }

  assert.doesNotThrow(() => check(strip('readable')))
  assert.throws(() => check(strip('fixed')), /continuous visible movement/)

  for (const style of ['erased', 'transparent'] as const) {
    assert.throws(() => check(strip(style)), /disappears and returns elsewhere near frame 10/)
  }
})

test('tracked native lines share their ink bounds independently of any panel', () => {
  const canvas = createCanvas(1080, 1920)
  const capture = observeText(canvas)
  const ctx = canvas.getContext('2d')

  capture.trackText('caption', () => {
    ctx.fillRect(120, 400, 900, 600)
    ctx.fillStyle = 'white'
    ctx.font = '58px Arial'
    ctx.fillText('Above', 200, 520)
    ctx.fillText('Below', 480, 880)
  })

  const [lines] = capture.finish().values()

  assert.ok(lines && lines.width > 380 && lines.width < 500)
  assert.ok(lines.height > 385 && lines.height < 440)
})

test('a single missing frame during travel is caught between storyboard samples', () => {
  assert.throws(
    () =>
      check((ctx, t) => {
        if (t !== 0.5) {
          ctx.fillText('Example', 120 + 600 * t, 640)
        }
      }),
    /headline disappears and returns elsewhere near frame 11/,
  )
})

test('checks the caption independently of a moving title, artwork and edge metadata', () => {
  for (const frozen of [true, false]) {
    assert.throws(
      () =>
        check((ctx, t) => {
          ctx.fillRect(0, 0, 100 + 900 * t, 100)
          ctx.fillText('Example', 300 + 300 * t, 670)
          ctx.fillText('26', 250 + 450 * t, 130)
          ctx.font = '46px Arial'
          ctx.globalAlpha = frozen || t < 0.37 || t > 0.63 ? 1 : 0
          ctx.fillText('A short caption', 170, frozen ? 1300 : 1200 + 500 * t)
        }),
      /cue 1 caption/,
    )
  }
})

test('visible translation, resizing and holds work with native Canvas and drawText', () => {
  assert.doesNotThrow(() =>
    check((ctx, t) => {
      const p = Math.min(1, Math.max(0, (t - 0.3) * 2.5))

      ctx.save()
      ctx.translate(200 + 400 * p, 680 - 80 * p)
      ctx.rotate(0.1 * p)
      ctx.strokeStyle = '#111'
      ctx.lineWidth = 3
      ctx.strokeText('Example', 0, 0)
      ctx.restore()
      drawText(ctx, 'A short caption', 540, 1100, {
        size: 52 + 28 * p,
        color: '#222',
        face: 'Arial',
        align: 'center',
      })
    }),
  )
  assert.doesNotThrow(() =>
    check((ctx, t) => {
      ctx.globalAlpha = Math.min(1, t * 10, (1 - t) * 10)
      ctx.fillText('Example', 140 + 400 * t, 720)
    }),
  )
})

test('rejects a smooth return to the opening pose for either line, including a change of size', () => {
  for (const role of ['headline', 'caption', 'size']) {
    assert.throws(
      () =>
        check((ctx, t) => {
          const bounce = Math.sin(Math.PI * t) ** 2
          const y = role === 'size' ? 1280 : 1280 - 200 * (role === 'caption' ? bounce : t)

          ctx.fillText('Example', 120 + 380 * (role === 'headline' ? bounce : t), 530)
          ctx.font = (role === 'size' ? 42 + 62 * bounce : 42) + 'px Arial'
          ctx.fillText('Result', 240, y)
        }),
      role === 'headline' ? /headline.*returns.*frame/ : /caption.*returns.*frame/,
      role,
    )
  }
})

test('sees a shared excursion even when both lines finish slightly displaced', () => {
  assert.throws(
    () =>
      check((ctx, t) => {
        const turn = Math.sin(Math.PI * t) ** 2

        ctx.fillText('Example', 110 + 370 * turn, 320 + 75 * t + 320 * turn)
        ctx.font = '44px Arial'
        ctx.fillText('Result', 280, 1560 + 80 * t - 320 * turn)
      }),
    /headline and caption.*return.*frame/,
  )
})

test('a lone tracked headline must carry the reveal even when the words change', () => {
  assert.throws(
    () =>
      check((ctx, t, track) => {
        const x = 170 + 400 * Math.sin(Math.PI * t) ** 2 + 80 * t

        track('headline', () => ctx.fillText(t < 0.5 ? 'Start' : 'Done', x, 800))
      }),
    /Reel 1 cue 1 headline.*returns.*frame 10/,
  )
})

test('a line can return to center when a lasting scale change takes over', () => {
  assert.doesNotThrow(() =>
    check((ctx, t) => {
      ctx.textAlign = 'center'
      ctx.font = 60 + 110 * t + 'px Arial'
      ctx.fillText('Example', 540 + Math.sin(Math.PI * t) * 190, 810)
    }),
  )
})

test('permits a curved handoff, a short overshoot and a hold in a new composition', () => {
  assert.doesNotThrow(() =>
    check((ctx, t) => {
      const p = Math.min(1, t / 0.7)

      ctx.fillText('Example', 190 + 300 * Math.sin(Math.PI * p), 420 + 390 * p)
      ctx.font = '46px Arial'
      ctx.fillText('Result', 180 + 280 * p + 120 * Math.sin(Math.PI * p), 1340)
    }),
  )
})

test('a late reset and an exit after a round trip both fail', () => {
  for (const reset of [true, false]) {
    const shot = new ShotMotion()

    for (let frame = 0; frame < 100; frame++) {
      const t = frame / 99
      const x = reset
        ? 350 * Math.min(1, 2 * t, (1 - t) * 9)
        : 350 * (Math.sin(Math.PI * Math.min(1, t / 0.8)) ** 2 + Math.max(0, t - 0.88) * 7)

      shot.add(frame, new Map([['Word', { x: 220 + x, y: 460, width: 140, height: 66 }]]))
    }

    assert.throws(() => shot.check('Reel 1 cue 1', 'Word', 12), /headline.*returns.*frame/)
  }
})

test('a late return cannot hide behind a smaller turn during the main action', () => {
  const shot = new ShotMotion()

  for (let frame = 0; frame < 100; frame++) {
    const t = frame / 99
    const x = 170 + 400 * Math.sin(Math.PI * t) ** 2 + 84 * Math.min(1, t * 1.5, (1 - t) * 9)

    shot.add(
      frame,
      new Map([
        ['Word', { x, y: 440, width: 240, height: 70 }],
        ['Label', { x: 310, y: 1530 - 440 * t, width: 320, height: 46 }],
      ]),
    )
  }

  assert.throws(() => shot.check('Reel 1 cue 1', 'Word', 12), /headline.*returns.*frame/)
})

test('an isolated accent can accompany a reveal but cannot carry a reel', () => {
  for (const role of ['headline', 'caption']) {
    const shots = [1, 1.25, 1.5, 1, 2, 4].map((power, i) =>
      check((ctx, t) => {
        const p = t ** power
        const accent = 80 * p + 320 * Math.sin(Math.PI * p) ** 2

        ctx.fillText('Example', 160 + (role === 'headline' && i < 3 ? accent : 340 * p), 570)
        ctx.font = '44px Arial'
        ctx.fillText('Detail', 150, 1410 - (role === 'caption' && i < 3 ? accent : 350 * t))
      }),
    )

    assert.doesNotThrow(() => checkRhythm(shots.slice(2), 2))
    assert.throws(
      () => checkRhythm(shots.slice(0, 4), 2),
      /Reel 2 repeatedly sends text out and back/,
    )
  }
})

test('a changing string can be tracked without giving credit for hidden movement', () => {
  const draw =
    (hidden: boolean): Draw =>
    (ctx, t, track) => {
      track('headline', () => {
        ctx.globalAlpha = hidden && t > 0.3 && t < 0.7 ? 0 : 1
        ctx.fillText('No. ' + Math.round(100 * t), 180 + 400 * t, 740)
      })
    }

  assert.doesNotThrow(() => check(draw(false)))
  assert.throws(() => check(draw(true)), /disappears/)
})

test('tracked lettering must be painted synchronously in separate roles', () => {
  const { trackText } = observeText(createCanvas(1080, 1920))

  assert.throws(
    () => trackText('headline', () => trackText('caption', () => {})),
    /separate trackText calls/,
  )
  assert.throws(() => trackText('headline', () => Promise.resolve()), /synchronously/)
  assert.doesNotThrow(() => trackText('caption', () => {}))
})

test('custom image and path lettering contribute only their visible pixels', () => {
  const layer = createCanvas(400, 120)
  const ink = layer.getContext('2d')

  ink.font = '74px Arial'
  ink.fillText('Example', 12, 86)

  const image =
    (hide: boolean): Draw =>
    (ctx, t, track) => {
      ctx.fillText('Artwork', 120 + 400 * t, 370)
      track('headline', () => {
        ctx.save()
        ctx.globalAlpha = hide ? 0 : 1
        ctx.drawImage(layer, 570 - 430 * t, 610)
        ctx.restore()
      })
      track('caption', () => {
        // A vector plus sign.
        ctx.beginPath()
        ctx.rect(200 + 400 * t, 1200, 100, 24)
        ctx.rect(238 + 400 * t, 1162, 24, 100)
        ctx.fill()
      })
    }

  assert.doesNotThrow(() => check(image(false)))
  assert.throws(() => check(image(true)), /no visible story text/)
})

test('a long gap in the caption cannot masquerade as two short appearances', () => {
  assert.throws(
    () =>
      check((ctx, t) => {
        ctx.fillText('Example', 150 + 400 * t, 700)
        ctx.font = '50px Arial'
        if (t <= 0.1 || t >= 0.9) {
          ctx.fillText('Label', t <= 0.1 ? 250 : 700, 900)
        }
      }),
    /caption disappears/,
  )
})

test('unrelated motion, a few pixels of drift and missing lettering do not qualify', () => {
  assert.throws(
    () =>
      check((ctx, t) => {
        if (Math.round(t * 20) % 2 === 0) {
          ctx.fillText('Example', 340 + 80 * t, 710)
        }
      }),
    /continuous visible movement/,
  )
  assert.throws(
    () =>
      check((ctx, t) => {
        ctx.fillText('Example', 340 + t * 8, 710)
        ctx.fillRect(0, 1200, t * 930, 130)
      }),
    /continuous visible movement/,
  )
  assert.throws(
    () =>
      check((ctx, t) => {
        ctx.fillText('Moving masthead', t * 200, 92)
      }),
    /no visible story text/,
  )
})

const storyInput = story(demo(2026), 2026, 'Example', false)

function film(
  frame: Film['frame'],
  times: number[],
  stats = false,
  title = stats ? 'Numbers' : 'Debuts',
): Film {
  return {
    chapter: {
      title,
      kind: stats ? 'stats' : 'stories',
      cues: times.map((at, i) => ({ at, layout: 'scene ' + i, motion: 'action ' + i })),
    },
    posters: times.map(() => () => {}),
    frame,
  }
}

test('both series export paths check the opener before writing, without changing standalone films', async () => {
  const hidden = film(
    ({ ctx, frame }) => {
      ctx.font = '74px Arial'
      ctx.fillText('Example', frame < 12 ? 120 : 520, 660)
    },
    [0.8],
  )
  const stats = film(hidden.frame, [0], true)
  const outputs = await directFilms(() => [hidden, stats], storyInput, productIndex([]))

  for (const cardsOnly of [true, false]) {
    await assert.rejects(render(outputs, import.meta.filename, cardsOnly), /Reel 1 opener headline/)
  }

  await assert.rejects(outputs[1].checkMotion!(), /Reel 2 cue 1 headline/)
  const [standalone] = await directFilms(() => [hidden], storyInput)

  assert.equal(standalone.checkMotion, undefined)
})

test('renaming identical vertical swaps does not count as varying the staging', async () => {
  const positions = [0, 0.6, 1.2, 1.8]
  const move =
    (varied: boolean): Film['frame'] =>
    ({ ctx, seconds }) => {
      const i = positions.filter((at) => at <= seconds).length - 1
      const t = Math.min(1, (seconds - positions[i]) / ((positions[i + 1] ?? 30) - positions[i]))

      ctx.font = '56px Arial'
      if (varied && i % 2) {
        ctx.fillText('Example', 120 + 400 * t, 650)
      } else {
        ctx.fillText('Example', 400, i % 2 ? 1500 - 1100 * t : 400 + 1100 * t)
      }
    }

  const outputs = await directFilms(
    () => [film(move(false), positions), film(move(true), positions, true)],
    storyInput,
    productIndex([]),
  )

  await assert.rejects(outputs[0].checkMotion!(), /repeats the same/)
  await outputs[1].checkMotion!()
})

test('checks artwork and lettering at both ends of a shot and reports every failed reel before writing', async () => {
  const starts = [0, 15]
  const paint: Film['frame'] = ({ ctx, frame }) => {
    const i = frame % 450

    ctx.font = '68px Arial'
    ctx.fillText('Example', 160 + i * 0.5 + (i === 5 ? 250 : 0), 640)
    ctx.fillRect(i === 440 ? 800 : 160, 1000, 90, 90)
  }

  const outputs = await directFilms(
    () => [film(paint, starts), film(paint, starts, true)],
    storyInput,
    productIndex([]),
  )

  await assert.rejects(render(outputs, import.meta.filename, true), (error: Error) => {
    assert.match(error.message, /Reel 1 cue 1 headline.*frame 5/)
    assert.match(error.message, /Reel 1 cue 1 artwork jumps.*frame 440/)
    assert.match(error.message, /Reel 2 cue 2 artwork jumps.*frame 890/)
    assert.match(error.message, /Reel 2 cue 2 headline.*frame 455/)

    return true
  })
})

test('a brief dropout during a hold still breaks continuous reading', () => {
  assert.throws(
    () =>
      check((ctx, t) => {
        if (t !== 0.75) {
          ctx.fillText('Example', 120 + 300 * Math.min(1, t * 2), 650)
        }
      }),
    /continuous visible movement.*frame 16/,
  )
})

test('invalid coordinates identify the reel, shot and frame before Canvas pixel readback', async () => {
  const paint: Film['frame'] = ({ ctx, frame, trackText }) => {
    if (frame === 5) {
      trackText('headline', () => ctx.fillText('Example', Number.NaN, 500))
    }
  }

  const invalidBox: Film['frame'] = ({ ctx, frame }) => {
    if (frame === 3) {
      ctx.fillRect(20, 200, Number.POSITIVE_INFINITY, 100)
    }
  }

  const outputs = await directFilms(
    () => [film(paint, [0]), film(invalidBox, [1], true)],
    storyInput,
    productIndex([]),
  )

  await assert.rejects(outputs[0].checkMotion!(), /Reel 1 cue 1 at frame 5.*Invalid text geometry/)
  await assert.rejects(
    outputs[1].checkMotion!(),
    /Reel 2 opener at frame 3.*Invalid artwork geometry/,
  )
})

test('a centered headline shrinking over a growing caption is one arrangement even when mirrored and retimed', () => {
  const shots = (move: boolean) =>
    Array.from({ length: 6 }, (_, i) =>
      check((ctx, t) => {
        const direction = i % 2 ? -1 : 1
        const p = t ** (i + 1)
        const q = t ** (6 - i)
        const size = move && i % 2 ? 100 + 50 * p : 140 - 40 * p

        ctx.textAlign = 'center'
        ctx.font = size + 'px Arial'
        ctx.fillText('Example', 540 + direction * p * 75, i % 2 ? 520 - 250 * p : 1250 + 250 * p)
        ctx.font = 45 + 15 * q + 'px Arial'
        ctx.fillText('Result', 540 - direction * 52 * (1 - q), 1500 - 350 * q)
      }),
    )

  assert.throws(() => checkRhythm(shots(false), 3), /Reel 3.*same centered/)
  assert.doesNotThrow(() => checkRhythm(shots(true), 4))
})

test('a repeating subtitle strip across chapters shows up in the draft and blocks both delivery paths', async () => {
  const times = [1, 8, 15, 23]
  const draw: Film['frame'] = ({ ctx, seconds }) => {
    const i = times.filter((t) => seconds >= t).length - 1
    const start = times[i] ?? 0
    const t = (seconds - start) / ((times[i + 1] ?? 30) - start)

    ctx.font = '78px Arial'
    ctx.fillText('Example', 95 + 330 * t ** (2 + i), 600 + 90 * i)
    ctx.font = '46px Arial'
    ctx.fillText('A caption', 400 + 5 * i, 1390 + 193 * t)
  }

  const outputs = await directFilms(
    () => [film(draw, times), film(draw, times, false, 'Tools'), film(draw, times, true)],
    storyInput,
    productIndex([]),
  )
  const sample: Composition[][] = [[], [], []]

  for (const [i, output] of outputs.entries()) {
    await output.review!(sample[i])
  }

  assert.deepEqual(
    sample.map((c) => c.length),
    [4, 4, 0],
  )
  const problem = /caption.*8 of 8 story scenes/

  assert.match(endpointProblem(sample) ?? '', problem)
  assert.equal(endpointProblem([[...sample[0], ...sample[1]]]), undefined)

  const varied = Array.from({ length: 4 }, (_, j) => ({
    headline: [290, 310, 540, 650] as const,
    caption: [210 + j * 116, 680, 440, 440] as const,
  }))

  assert.equal(endpointProblem([sample[0], varied]), undefined)
  assert.match(endpointProblem([varied, varied]) ?? '', /headline.*8 of 8/)

  for (const cardsOnly of [true, false]) {
    await assert.rejects(render(outputs, import.meta.filename, cardsOnly), problem)
  }
})

test('the numbers chapter checks its own chart layouts in the draft and full proof, excluding its opening', async (t) => {
  const times = [1, 6, 12, 18, 24]
  const paint =
    (varied: boolean): Film['frame'] =>
    ({ ctx, seconds }) => {
      const i = times.filter((a) => seconds >= a).length - 1
      const start = times[i] ?? 0
      const p = (seconds - start) / ((times[i + 1] ?? 30) - start)
      const y = i < 0 || (varied && i % 2) ? 765 : 1476

      ctx.font = '111px Arial'
      ctx.fillText('12', 90 + 243 * p ** (i + 2), 390 + i * 27)
      ctx.font = '65px Arial'
      ctx.fillText('projects', 440 + i * 10, y + 152 * p)
    }

  const warning = t.mock.method(console, 'warn', () => {})

  for (const varied of [false, true]) {
    const outputs = await directFilms(
      () => [film(paint(false), times), film(paint(varied), times, true)],
      storyInput,
      productIndex([]),
    )
    const samples: Composition[] = []

    warning.mock.resetCalls()
    await outputs[1].review!(samples)
    assert.deepEqual(samples, [])
    const issue = /opposite sides.*5 of 5 finale scenes/

    assert.equal(
      warning.mock.calls.some((call) => issue.test(call.arguments.join(' '))),
      !varied,
    )
    if (varied) {
      assert.deepEqual(await outputs[1].checkMotion!(), [])
    } else {
      await assert.rejects(outputs[1].checkMotion!(), issue)
    }
  }
})

test('measures repeated timing and coupled lettering regardless of cue names', async () => {
  const positions = [0, 7, 15, 23]
  const paint =
    (style: 'paired' | 'same' | 'varied'): Film['frame'] =>
    ({ ctx, seconds }) => {
      const i = positions.filter((at) => at <= seconds).length - 1
      const t = (seconds - positions[i]) / ((positions[i + 1] ?? 30) - positions[i])
      const p = style === 'same' ? t : t ** (i + 1)
      const x = i % 2 ? 570 - 380 * p : 170 + 380 * p

      ctx.font = '62px Arial'
      ctx.fillText('Example', x, 620)
      ctx.font = '48px Arial'
      if (style === 'paired') {
        ctx.fillText('Next', x, 790)
      } else {
        ctx.fillText('Next', 450, 1100 + 400 * t ** 2)
      }
    }

  const shots = await directFilms(
    () => [
      film(paint('paired'), positions),
      film(paint('same'), positions, false, 'Tools'),
      film(paint('varied'), positions, true),
    ],
    storyInput,
    productIndex([]),
  )

  await assert.rejects(shots[0].checkMotion!(), /stacked as one moving block/)
  await assert.rejects(shots[1].checkMotion!(), /headline and caption timing/)
  await shots[2].checkMotion!()
})

test('opposite text bands are one structure across a series even with different alignments and reversed roles', () => {
  const box = (x: number, y: number, width = 332, height = 96) => ({ x, y, width, height })
  const shots = Array.from({ length: 12 }, (_, i) => {
    const x = 202 + (i % 6) * 126
    const top = [box(x, 588), box(540, 373), box(1080 - x, 282)]
    const bottom = [box(1080 - x, 1274), box(519, 1474), box(x, 1638)]

    return i % 2 ? describeComposition(bottom, top) : describeComposition(top, bottom)
  })
  const t = [box(255, 377), box(581, 422)]
  const c = [box(593, 1244), box(554, 1447)]
  const alternatives = [
    describeComposition(t, [box(432, 1243), box(447, 603)]),
    describeComposition([box(111, 573, 156, 711), box(233, 672, 138, 770)], c),
    describeComposition([box(240, 736, 487, 453), box(497, 739, 553, 574)], c),
    describeComposition(t, []),
    describeComposition([box(397, 552), box(548, 893), box(363, 864), box(427, 330)], c),
  ]

  assert.ok(shots.every((s) => s.separated))
  assert.ok(alternatives.every((s) => !s.separated))
  assert.match(
    endpointProblem([shots.slice(0, 6), shots.slice(6)]) ?? '',
    /opposite top and bottom bands in 12 of 12/,
  )
  assert.match(
    endpointProblem([shots.slice(0, 4), [], shots.slice(4, 8), alternatives.slice(0, 4)]) ?? '',
    /8 of 12/,
  )
  assert.equal(endpointProblem([shots.slice(0, 4), shots.slice(4, 7), alternatives]), undefined)
  assert.equal(endpointProblem([shots, alternatives.slice(0, 2)]), undefined)
  assert.equal(endpointProblem([shots.slice(0, 3), shots.slice(3, 7)]), undefined)
})
