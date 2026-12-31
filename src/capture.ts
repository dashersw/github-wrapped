import { createCanvas, loadImage } from '@napi-rs/canvas'
import { chromium, type Locator, type Page } from 'playwright-core'
import { existsSync, writeFileSync } from 'node:fs'
import { isIP } from 'node:net'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

function webAddress(url: URL) {
  return (
    url.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    !url.password &&
    url.hostname.includes('.') &&
    !isIP(url.hostname) &&
    !/\.(?:local|localhost|internal|home|lan)\.?$/i.test(url.hostname)
  )
}

export function captureOptions(args: string[]) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      width: { type: 'string', default: '1280' },
      selector: { type: 'string' },
      heading: { type: 'string' },
      features: { type: 'boolean' },
      out: { type: 'string' },
    },
  })
  const raw = positionals[0]
  const url = raw && URL.canParse(raw) ? new URL(raw) : undefined
  const width = Number(values.width)
  const out = values.out
  const selector = values.selector?.trim()
  const heading = values.heading?.trim()
  const features = Boolean(values.features)

  if (positionals.length !== 1 || !url || !webAddress(url) || url.hash || url.search) {
    throw new Error('Choose a verified public HTTPS page without credentials, query or fragment.')
  }

  if (!Number.isInteger(width) || width < 360 || width > 1920) {
    throw new Error('Set --width to a viewport width from 360 to 1920.')
  }

  if (!out || !/\.png$/i.test(out) || existsSync(out)) {
    throw new Error('Use --out with a new PNG filename.')
  }

  if (
    selector === '' ||
    heading === '' ||
    [selector, heading, features].filter(Boolean).length > 1
  ) {
    throw new Error('Choose either a nonempty --heading, one --selector or --features.')
  }

  return { url, width, out, selector, heading, features }
}

// A feature card often contains a working example far below the fold.
// Prefer its nearest substantial container. A surrounding grid with many
// other headings is ambiguous and needs a more precise selector.
export async function feature(page: Page, heading: string) {
  const label = page.getByRole('heading', { name: heading, exact: true })

  if ((await label.count()) !== 1) {
    throw new Error('Choose a unique, visible heading or use --selector.')
  }

  await label.scrollIntoViewIfNeeded()
  const bounds = await label.boundingBox()
  let area = label
  let compact

  for (let depth = 0; bounds && depth < 8; depth++) {
    area = area.locator('xpath=parent::*[not(self::html or self::body or self::main)]')
    if (!(await area.count()) || (await area.getByRole('heading').count()) !== 1) {
      break
    }

    const box = await area.boundingBox()

    if (box && box.height >= bounds.height + 110 && box.width >= 160) {
      // Some cards wrap only the icon, heading and subtitle in a
      // substantial header. Look for its sibling preview before settling.
      if (box.height >= bounds.height + 210) {
        return area
      }

      compact ??= area
    }
  }

  if (compact) {
    return compact
  }

  throw new Error('Could not isolate a feature around this heading. Choose a crop with --selector.')
}

const settings = { animations: 'disabled', type: 'png' } as const

async function prepare(page: Page, area: Locator, detail: boolean) {
  await area.waitFor({ state: 'visible' })
  if (detail) {
    await area.scrollIntoViewIfNeeded()
  }

  // Give lazy artwork in the selected region a chance to resolve.
  await area.locator('img[loading="lazy"]').evaluateAll((images) => {
    for (const image of images) {
      image.setAttribute('loading', 'eager')
    }
  })
  await page.waitForLoadState('load')
  await page.evaluate('document.fonts.ready.then(() => true)')
}

// Prefer actual examples to the pitch above them. These are visual leads,
// never a claim that the picture is an accurate depiction of the product.
async function panelDetail(area: Locator) {
  return area.evaluate((panel) => {
    const heading = panel.querySelector('h1,h2,h3,h4,h5,h6,[role="heading"]')
    const bottom = heading?.getBoundingClientRect().bottom
    const region = panel.getBoundingClientRect()
    let rows = 0

    for (const child of panel.querySelectorAll('*')) {
      const box = child.getBoundingClientRect()

      if (box.height < 10 || box.width < 8) {
        continue
      }

      // A decorative canvas behind a heading can span the entire panel.
      if (
        child.matches('img,svg,video,canvas,picture,pre,table') &&
        box.width >= 100 &&
        box.height >= 80 &&
        (box.width < region.width * 0.96 || box.height < region.height * 0.96)
      ) {
        return true
      }

      // HTML demos often consist solely of controls and text in divs.
      if (bottom === undefined || box.top < bottom - 4 || child.children.length) {
        continue
      }

      if (child.textContent?.trim() || child.matches('input,select,textarea')) {
        rows++
      }
    }

    // Pricing tiers and bullet lists also have many lines of text.
    return rows >= 5 && panel.querySelectorAll('li').length < 4
  })
}

// Keep filenames independent of all page-supplied text. A text-only intro
// must not crowd a later product screen out of a twelve-picture sheet.
export async function featureSheet(page: Page, scale: number) {
  const labels = await page.getByRole('heading').allInnerTexts()
  const views: Buffer[] = []
  const examples: Locator[] = []
  const others: Locator[] = []
  let skipped = 0
  let details = 0

  for (const label of labels.slice(0, 48)) {
    try {
      const area = await feature(page, label.replace(/\s+/g, ' ').trim())

      if (await panelDetail(area)) {
        examples.push(area)
      } else {
        others.push(area)
      }
    } catch (error) {
      if (page.isClosed()) {
        throw error
      }

      skipped++
    }
  }

  for (const area of [...examples, ...others]) {
    if (views.length >= 12) {
      break
    }

    try {
      await prepare(page, area, true)
      const box = await area.boundingBox()

      if (
        !box ||
        box.width * box.height * scale * scale > 6_000_000 ||
        box.height > box.width * 3
      ) {
        skipped++
        continue
      }

      views.push(await area.screenshot(settings))
      if (examples.includes(area)) {
        details++
      }
    } catch (error) {
      if (page.isClosed()) {
        throw error
      }

      // Repeated headings, navigation labels and grids need a manual crop.
      skipped++
    }
  }

  if (!views.length) {
    throw new Error(
      'No feature cards could be isolated. Capture a specific region with --selector.',
    )
  }

  const columns = Math.min(3, views.length)
  const wall = createCanvas(360 * columns, 352 * Math.ceil(views.length / columns))
  const ctx = wall.getContext('2d')

  ctx.fillStyle = '#191916'
  ctx.fillRect(0, 0, wall.width, wall.height)
  ctx.fillStyle = '#f6f1dc'
  ctx.font = 'bold 16px monospace'
  ctx.imageSmoothingQuality = 'high'

  for (const [i, png] of views.entries()) {
    const image = await loadImage(png)
    const ratio = Math.min(336 / image.width, 294 / image.height)
    const width = image.width * ratio
    const height = image.height * ratio
    const x = (i % columns) * 360
    const y = Math.floor(i / columns) * 352

    ctx.drawImage(image, x + (360 - width) / 2, y + (312 - height) / 2, width, height)
    ctx.fillText(`${number(i)}   ${image.width} × ${image.height}`, x + 12, y + 334)
    if (i < details) {
      ctx.fillStyle = '#e5fc66'
      ctx.fillText('DETAIL', x + 280, y + 334)
      ctx.fillStyle = '#f6f1dc'
    }
  }

  return { preview: wall.toBuffer('image/png'), views, details, skipped, total: labels.length }
}

const number = (i: number) => String(i + 1).padStart(2, '0')

export function featureFiles(out: string, count: number) {
  const paths = Array.from({ length: count }, (_, i) => out.slice(0, -4) + '-' + number(i) + '.png')

  if (paths.some((file) => existsSync(file))) {
    throw new Error('A numbered crop already exists. Choose a new --out PNG filename.')
  }

  return paths
}

// A site can render the actual product in HTML without offering a downloadable
// screenshot. Use a fresh browser, never the creator's logged-in profile.
async function capture({
  url,
  width,
  out,
  selector,
  heading,
  features,
}: ReturnType<typeof captureOptions>) {
  const channel = existsSync(chromium.executablePath()) ? 'chromium' : 'chrome'
  const browser = await chromium.launch({ channel, chromiumSandbox: true })

  try {
    const scale = width > 1440 ? 1 : 2
    const context = await browser.newContext({
      acceptDownloads: false,
      serviceWorkers: 'block',
      viewport: { width, height: 900 },
      deviceScaleFactor: scale,
      reducedMotion: 'reduce',
    })

    await context.route('**/*', (route) => {
      const request = route.request()
      const target = new URL(request.url())
      const allowed =
        webAddress(target) &&
        request.method() === 'GET' &&
        (!request.isNavigationRequest() || target.origin === url.origin)

      return allowed ? route.continue() : route.abort()
    })

    const page = await context.newPage()

    page.setDefaultTimeout(20000)

    const result = await page.goto(url.href, { waitUntil: 'domcontentloaded' })

    if (!result?.ok() || new URL(page.url()).origin !== url.origin) {
      throw new Error('Check the public page and use its final canonical address.')
    }

    if (heading || features) {
      await page.waitForLoadState('load')
      await page.evaluate('document.fonts.ready.then(() => true)')
    }

    if (features) {
      const { preview, views, details, skipped, total } = await featureSheet(page, scale)
      const files = featureFiles(out, views.length)

      for (const [i, file] of files.entries()) {
        writeFileSync(file, views[i], { flag: 'wx', mode: 0o600 })
      }

      writeFileSync(out, preview, { flag: 'wx', mode: 0o600 })
      console.log(
        `Captured ${views.length} numbered crops from ${total} headings. Skipped ${skipped}, left ${total - skipped - views.length} uncaptured. ` +
          `${details} possible examples first. Choose the working interface over marketing text. Inspect the full-size PNGs for privacy and readability.`,
      )

      return
    }

    const area = heading
      ? await feature(page, heading)
      : page.locator(selector ? 'css=' + selector : 'html')
    const detail = Boolean(selector || heading)

    await prepare(page, area, detail)
    const size = detail
      ? await area.boundingBox()
      : await page.evaluate<{ width: number; height: number }>(
          '({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight})',
        )

    if (!size || size.width * size.height * scale * scale > 42_000_000) {
      throw new Error('Choose a smaller visible region with --selector or use a narrower layout.')
    }

    const png = detail
      ? await area.screenshot(settings)
      : await page.screenshot({ ...settings, fullPage: true })

    writeFileSync(out, png, { flag: 'wx', mode: 0o600 })
    console.log(
      `Captured ${png.readUInt32BE(16)} × ${png.readUInt32BE(20)}. Inspect the crop and remove private details before use.`,
    )
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    await capture(captureOptions(process.argv.slice(2)))
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Page capture failed.')
    process.exitCode = 1
  }
}
