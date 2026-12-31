import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import direct from '../examples/director.ts'
import { demo } from '../src/cards.ts'
import { story } from '../src/director.ts'
import { drawText } from '../src/typography.ts'
import { face as cut } from '../src/faces.ts'

test('tight display and supporting type register separate cuts and preserve their natural ink', () => {
  const c = createCanvas(850, 320)
  const ctx = c.getContext('2d')
  const render = (name: 'interTight' | 'interTightHeavy') => {
    ctx.reset()
    const face = cut(name)

    assert.ok(GlobalFonts.has(face))
    const box = drawText(ctx, 'Solo', 50, 160, {
      face,
      size: 260,
      color: '#201221',
      tracking: -0.012,
    })

    assert.equal(box.size, 260)
    assert.ok(box.width > 390 && box.width < 700)

    return Buffer.from(c.data())
  }

  const a = render('interTight')
  const b = render('interTightHeavy')

  assert.ok(!a.equals(b))
  assert.ok(a.equals(render('interTight')))
})

test('stacked words fit as one type size, with a fixed ink gap and a common edge', () => {
  const page = createCanvas(810, 700)
  const ctx = page.getContext('2d')
  const base = { face: cut('dmSerifItalic'), size: 270, color: '#231520', tracking: -0.02 }
  const lines = ['Night', 'Line', 'Q']

  for (const [maxWidth, maxHeight] of [
    [420, 660],
    [770, 390],
  ]) {
    for (const align of ['left', 'center', 'right'] as const) {
      ctx.reset()
      const gap = 0.06
      const anchor = { left: 20, center: 405, right: 790 }[align]
      const style = { ...base, align, maxWidth, maxHeight, gap }
      const block = drawText(ctx, lines, anchor, 350, style)

      assert.ok(block.size < base.size && block.width <= maxWidth && block.height <= maxHeight)
      assert.equal(block.left + block.width * { left: 0, center: 0.5, right: 1 }[align], anchor)
      assert.equal(block.top + block.height / 2, 350)

      const check = createCanvas(810, 700)
      const native = check.getContext('2d')
      let y = block.top

      native.font = `${block.size}px "${style.face}"`
      native.fillStyle = style.color
      native.letterSpacing = base.tracking * block.size + 'px'

      for (const line of lines) {
        const m = native.measureText(line)
        const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
        const x = anchor - w * { left: 0, center: 0.5, right: 1 }[align]

        native.fillText(line, x + m.actualBoundingBoxLeft, y + m.actualBoundingBoxAscent)
        y += m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + gap * block.size
      }

      assert.ok(Math.abs(y - gap * block.size - block.top - block.height) < 0.01)
      assert.ok(page.data().equals(check.data()))
      ctx.reset()
      assert.deepEqual(drawText(ctx, lines.join('\r\n'), anchor, 350, style), block)
      assert.ok(page.data().equals(check.data()))
    }
  }
})

test('invalid lines or spacing leave the surface untouched', () => {
  const page = createCanvas(100, 100)
  const ctx = page.getContext('2d')
  const font = { face: cut('anton'), size: 15, color: '#141411' }

  for (const lines of [[], ['A', '  '], ['A\nB'], 'A\n\nB']) {
    assert.throws(() => drawText(ctx, lines, 0, 50, font), /visible/)
  }

  for (const gap of [-1, NaN, Infinity]) {
    assert.throws(() => drawText(ctx, ['A', 'B'], 0, 50, { ...font, gap }), /gap/)
  }

  assert.ok(page.data().every((v) => !v))
})

test('ink bounds only reduce the font size and preserve the original shapes', () => {
  const page = createCanvas(1080, 480)
  const ctx = page.getContext('2d')
  const face = 'Demo Unbounded Black'
  const color = '#111111'
  const style = { face, size: 220, color, maxWidth: 950 }
  const original = ctx.font
  const july = drawText(ctx, 'July', 40, 230, style)
  const september = drawText(ctx, 'September', 40, 230, style)

  assert.equal(july.size, style.size)
  assert.ok(july.width < style.maxWidth)
  assert.ok(september.size < july.size)
  assert.ok(september.width <= style.maxWidth)
  assert.equal(ctx.font, original)

  for (const [text, align] of [
    ['Drift', 'center'],
    ['SIDE', 'right'],
    ['8,047', 'left'],
  ] as const) {
    ctx.reset()
    const anchor = { left: 100, center: 540, right: 980 }[align]
    const actual = drawText(ctx, text, anchor, 240, { ...style, align, maxHeight: 120 })

    assert.ok(actual.height <= 120)
    assert.equal(actual.left + actual.width * { left: 0, center: 0.5, right: 1 }[align], anchor)

    // Compare the rendered glyphs to Canvas drawing the same pixel size directly.
    const expected = createCanvas(1080, 480)
    const native = expected.getContext('2d')

    native.font = `${actual.size}px "${face}"`
    native.fillStyle = color
    const metrics = native.measureText(text)

    native.fillText(
      text,
      actual.left + metrics.actualBoundingBoxLeft,
      actual.top + metrics.actualBoundingBoxAscent,
    )

    assert.ok(expected.data().some(Boolean))
    assert.ok(page.data().equals(expected.data()), text)
  }
})

test('poster and film lettering use the intended cuts without stretching or shearing', async () => {
  const data = demo(2026)
  const total = data.days.reduce((sum, n) => sum + n, 0).toLocaleString('en-US')
  const films = direct(story(data, 2026, 'Demo', true))
  const titles = new Map([
    ['Paper', 'Shrikhand'],
    ['NIGHT', 'Racing Sans One'],
    ['Drift', 'DM Serif Display Italic'],
    ['SIDE', 'Unbounded Black'],
    [total, 'Space Grotesk Bold'],
    ['COMMITS', 'Space Mono Bold'],
  ])

  for (const height of [1350, 1920]) {
    const width = 1080
    const ctx = createCanvas(width, height).getContext('2d')
    const paint = ctx.fillText.bind(ctx)
    const seen = new Set<string>()

    ctx.fillText = (text, x, y, maxWidth) => {
      assert.equal(maxWidth, undefined, text)
      const { a, b, c, d } = ctx.getTransform()

      assert.ok(Math.abs(Math.hypot(a, b) - Math.hypot(c, d)) < 1e-5, text)
      assert.ok(Math.abs(a * c + b * d) < 1e-5, text)
      const expected = titles.get(text)

      if (expected) {
        assert.ok(GlobalFonts.has('Demo ' + expected))
        assert.ok(ctx.font.includes('Demo ' + expected), text)
        seen.add(text)
      }

      paint(text, x, y)
    }

    for (const [index, film] of films.entries()) {
      if (height === 1350) {
        for (const draw of film.posters ?? []) {
          ctx.reset()
          await draw({ ctx, width, height })
        }
      } else {
        for (const seconds of index ? [0, 4, 11, 19, 27] : [0, 3, 6, 10, 19, 25]) {
          ctx.reset()
          await film.frame({
            ctx,
            width,
            height,
            seconds,
            frame: 30 * seconds,
            frames: 900,
            fps: 30,
            progress: (seconds * 30) / 899,
            trackText: (_, paint) => paint(),
          })
        }
      }
    }

    assert.deepEqual(seen, new Set(titles.keys()))
  }
})
