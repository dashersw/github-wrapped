import { requireMusic } from './audio.ts'
import { parseArgs } from 'node:util'
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DateTime } from 'luxon'
import { loadArtwork, checkDesign } from './artwork.ts'
import { resolveTheme } from './themes.ts'
import { collect } from './github.ts'
import { render, templates } from './studio.ts'
import { directFilms, loadDirector, story } from './director.ts'
import { productIndex } from './series.ts'
import { reviewCoverage } from './coverage.ts'
import { GlobalFonts } from '@napi-rs/canvas'
import { cards, demo } from './cards.ts'
import { writeStoryboards } from './storyboard.ts'

import type { Config, Design } from './types.ts'

export { checkScore, requireMusic } from './audio.ts'

async function main() {
  const flag = { type: 'boolean' } as const
  const string = { type: 'string' } as const
  const { values: v } = parseArgs({
    options: {
      year: string,
      timezone: string,
      demo: flag,
      series: flag,
      storyboard: flag,
      'include-private': flag,
      'owned-only': flag,
      pushes: flag,
      'cards-only': flag,
      'require-music': flag,
      config: string,
      director: string,
      artwork: string,
      theme: string,
      out: string,
      help: flag,
    },
  })

  if (v.help) {
    console.log(
      'npm start -- [--year YYYY] [--timezone UTC] [--demo] [--include-private] [--owned-only] [--pushes] [--cards-only] [--require-music] [--config FILE] [--series] [--storyboard] [--director FILE | --artwork FILE] [--theme NAME] [--out DIR]',
    )

    return
  }

  const zone = v.timezone ?? 'UTC'
  const year = Number(v.year ?? DateTime.now().setZone(zone).year)

  if (v.storyboard && (!v.demo || !v.series || v['cards-only'] || v['require-music'])) {
    throw new Error('Use npm run storyboard for a visual preview with fictional activity only.')
  }

  if (!Number.isInteger(year) || year < 1 || year > 9999 || !DateTime.now().setZone(zone).isValid) {
    throw new Error('Invalid year or time zone.')
  }

  const out = resolve(v.out ?? 'output')

  if (existsSync(out) && readdirSync(out).length) {
    throw new Error('Choose an empty output directory with --out.')
  }

  const cfg: Config = v.config ? JSON.parse(readFileSync(v.config, 'utf8')) : {}

  const handle = cfg.handle ?? (v.demo ? 'Demo' : 'My year in code')
  const root = v.config ? dirname(resolve(v.config)) : process.cwd()

  function asset<K extends 'music' | 'image' | 'font' | 'stats_music'>(
    obj: Partial<Record<K, string>>,
    key: K,
  ) {
    const value = obj[key]

    if (!value) {
      return
    }

    const path = resolve(root, value)

    if (!existsSync(path) || !statSync(path).isFile()) {
      throw new Error(`Missing local ${key} file.`)
    }

    obj[key] = path
  }

  if (v.director && (v.artwork || v.theme)) {
    throw new Error(
      '--director controls the entire frame. Use --theme and --artwork only in template mode.',
    )
  }

  if (v.series && !v.director) {
    throw new Error('Use --series with your personal --director module.')
  }

  if (v.director) {
    const path = realpathSync(v.director)
    const isExample = (name: string) => {
      const file = new URL('../examples/' + name + '.ts', import.meta.url)

      return existsSync(file) && path === realpathSync(file)
    }

    if ((v.series && isExample('director')) || (!v.demo && isExample('issue'))) {
      throw new Error(
        'Write an original director for a personal series. The example is a demo only.',
      )
    }
  }

  const products = v.series ? productIndex(cfg.products) : undefined

  if (products && cfg.products) {
    for (const note of reviewCoverage(root, cfg.products, year, v.demo ? v.timezone : zone)) {
      console.warn(note)
    }
  }

  const direct = v.director ? await loadDirector(v.director) : undefined
  const artwork = await loadArtwork(v.artwork)
  const theme = (v.theme ?? cfg.theme) as Config['theme']
  const groups = cfg.reels ?? []
  const scored = v['require-music'] && !v['cards-only']

  if (!direct) {
    resolveTheme(theme)
    resolveTheme(cfg.stats_theme)

    const prepare = (spec: Design) => {
      checkDesign(spec, artwork)
      asset(spec, 'image')
    }

    for (const design of Object.values(cfg.stats_design ?? {})) {
      prepare(design)
    }

    asset(cfg, 'font')
    asset(cfg, 'stats_music')

    for (const group of groups) {
      if (!Array.isArray(group.cards) || !group.cards.length || group.cards.length > 8) {
        throw new Error('Use 1 to 8 cards per custom reel.')
      }

      resolveTheme(group.theme)
      asset(group, 'music')

      for (const spec of group.cards) {
        prepare(spec)
      }
    }

    if (cfg.font && !GlobalFonts.registerFromPath(cfg.font, 'Wrapped')) {
      throw new Error('Invalid font.')
    }

    if (scored) {
      requireMusic([...groups.map((group) => group.music), cfg.stats_music])
    }
  }

  const data = v.demo
    ? demo(year)
    : collect({
        year,
        zone,
        includePrivate: v['include-private'],
        ownedOnly: v['owned-only'],
        pushes: v.pushes,
        aliases: cfg.aliases,
        reviewAliases: v.series,
      })

  const includePrivate = Boolean(v['include-private'] || v.demo)
  let outputs

  if (direct) {
    outputs = await directFilms(direct, story(data, year, handle, includePrivate, cfg), products)

    if (v.storyboard) {
      mkdirSync(out, { recursive: true })
      await writeStoryboards(outputs, out, true)
      console.log(
        `Visual draft in ${out}. Compare start and landing sheets, then run npm run proof for motion and audio checks.`,
      )

      return
    }

    for (const film of outputs) {
      asset(film, 'music')
    }

    if (scored && !v.series) {
      requireMusic(outputs.map((film) => film.music))
    }
  } else {
    groups.push({
      cards: cards(data, year, includePrivate, cfg.stats_design),
      theme: cfg.stats_theme,
      music: cfg.stats_music,
    })
    outputs = templates(groups, { handle, theme, artwork }, data, year)
  }

  mkdirSync(out, { recursive: true })
  await render(outputs, out, v['cards-only'], { requireScores: v.series && v['require-music'] })
  console.log(`Created media in ${out}. Review it before sharing.`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
