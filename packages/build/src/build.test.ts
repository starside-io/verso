import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildHtml, isBrowserAvailable, snapshotDeck } from './index.js'

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

let root: string
let airy: string
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'verso-build-'))
  mkdirSync(join(root, 'slides'))
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'assets/brand.woff2'), 'not really a font')
  writeFileSync(join(root, 'assets/dot.png'), Buffer.from(PIXEL, 'base64'))
  const write = (file: string, value: unknown) =>
    writeFileSync(join(root, file), JSON.stringify(value))
  write('deck.json', {
    title: 'A <b> & c',
    theme: {
      name: 'brand',
      colors: { primary: '#123456', secondary: '#4A90D9', classic: '#FFFFFF' },
      typography: { heading: 'Brand' },
      fonts: [{ family: 'Brand', src: 'assets/brand.woff2' }],
    },
    slide_order: ['fits', 'tight', 'hopeless', 'blank'],
  })
  const items = (n: number) => [
    { type: 'bullets', items: Array.from({ length: n }, (_, i) => `Point number ${i + 1}`) },
  ]
  write('slides/fits.json', { id: 'fits', title: 'Fits', content: [...items(3), { type: 'image', src: 'assets/dot.png' }] })
  write('slides/tight.json', { id: 'tight', title: 'Tight', content: items(14) })
  write('slides/hopeless.json', { id: 'hopeless', title: 'Hopeless', content: items(60) })
  write('slides/blank.json', {
    id: 'blank',
    title: 'Blank',
    source: 'Not counted',
    content: [{ type: 'svg', width: '0px', source: '<svg viewBox="0 0 9 9"><path d="M0 0h9"/></svg>' }],
  })
})
beforeAll(() => {
  airy = mkdtempSync(join(tmpdir(), 'verso-airy-'))
  mkdirSync(join(airy, 'slides'))
  const write = (file: string, value: unknown) =>
    writeFileSync(join(airy, file), JSON.stringify(value))
  write('deck.json', { title: 'Airy', theme: 'verso-slate', slide_order: ['card', 'list', 'steps', 'pinned'] })
  const card = { type: 'card', header: 'A', content: [{ type: 'text', text: 'One line' }] }
  write('slides/card.json', { id: 'card', title: 'Cards', layout: 'two-col', content: [card, card] })
  write('slides/list.json', {
    id: 'list',
    title: 'List',
    content: [{ type: 'bullets', items: ['One', 'Two', 'Three'] }],
  })
  const steps = ['Plan', 'Build', 'Run'].map((header) => ({ ...card, header }))
  write('slides/steps.json', { id: 'steps', title: 'Steps', layout: 'process', slots: { steps } })
  write('slides/pinned.json', {
    id: 'pinned',
    title: 'Pinned',
    layout: 'process',
    align: { vertical: 'top' },
    slots: { steps },
  })
  // Rows set apart whatever the layouts do.
  writeFileSync(join(airy, 'styles.css'), '.verso-bullets > li { margin-bottom: 130px; }')
})
afterAll(() => {
  for (const dir of [root, airy]) rmSync(dir, { recursive: true, force: true })
})

describe.skipIf(!isBrowserAvailable())('build', { timeout: 90_000 }, () => {
  it('exports html that depends on nothing outside the file', async () => {
    const { files, overflows } = await buildHtml({ projectRoot: root, quiet: true })
    const html = readFileSync(files[0]!.file, 'utf-8')
    expect(html).toContain('<title>A &lt;b> &amp; c - full</title>')
    const brand = Buffer.from('not really a font').toString('base64')
    expect(html).toContain(`url("data:font/woff2;base64,${brand}")`)
    expect(html).toContain(`src="data:image/png;base64,${PIXEL}"`)
    expect(html).not.toMatch(/url\("?(\.\/|assets|https?:)/)
    // The italic is dropped from a deck that never uses it.
    expect(html.match(/font-style: italic/g)).toBeNull()
    expect(overflows?.map((o) => o.slideId)).toEqual(['hopeless'])
  })

  it('fits every slide of an exported file before the browser prints it', async () => {
    const { files } = await buildHtml({ projectRoot: root, quiet: true })
    const browser = await puppeteer.launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.goto(pathToFileURL(files[0]!.file).href, { waitUntil: 'networkidle0' })
      const fits = () =>
        page.$$eval('.verso-slide', (els) => els.map((el) => (el as HTMLElement).dataset.fit))
      expect((await fits()).slice(1)).toEqual([null, null, null])
      await page.pdf()
      const [, tight, hopeless] = await fits()
      expect(Number(tight)).toBeLessThan(1)
      expect(Number(hopeless)).toBeLessThan(0.8)
      const shown = await page.$$eval(
        '.verso-slide',
        (els) => els.filter((el) => getComputedStyle(el).display !== 'none').length,
      )
      expect(shown).toBe(1)
    } finally {
      await browser.close()
    }
  })

  it('shrinks slides that need it and reports the ones that still do not fit', async () => {
    const { slides } = await snapshotDeck({ projectRoot: root, outDir: join(root, 'shots') })
    const [fits, tight, hopeless] = slides
    expect(fits).toMatchObject({ fitScale: 1, overflowPx: 0 })
    expect(tight!.fitScale).toBeLessThan(1)
    expect(tight!.overflowPx).toBe(0)
    expect(tight!.warnings.join()).toMatch(/shrunk/)
    expect(hopeless!.fitScale).toBeLessThan(0.8)
    expect(hopeless!.overflowPx).toBeGreaterThan(0)
    expect(hopeless!.overflowBlock).toEqual({ type: 'bullets', path: '0' })
    expect(hopeless!.warnings[0]).toMatch(/\(bullets at 0\)/)
    expect(hopeless!.warnings.join()).not.toMatch(/Stretched list/)
    expect(fits!.overflowBlock).toBeNull()
    // "Fits" plus three times "Point number n".
    expect(fits!.wordCount).toBe(10)
  })
  it('counts ink, not boxes, and reports lists that were pulled apart', async () => {
    const { slides } = await snapshotDeck({ projectRoot: airy, outDir: join(airy, 'shots') })
    const [card, list] = slides
    expect(card!.fillRatio).toBeLessThan(0.15)
    expect(card!.warnings.join()).toMatch(/fills only/)
    expect(list!.warnings.join()).toMatch(/Stretched list \(bullets at 0\)/)
  })
  it('sets a sparse slide larger and moves its body, but not its title, towards the middle', async () => {
    const { files } = await buildHtml({ projectRoot: airy, quiet: true })
    const browser = await puppeteer.launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.setViewport({ width: 1920, height: 1080 })
      const measure = async (n: number) => {
        await page.goto(`${pathToFileURL(files[0]!.file).href}#${n}`, { waitUntil: 'networkidle0' })
        await page.reload({ waitUntil: 'networkidle0' })
        return page.$eval('.verso-slide.is-current', (slide) => {
          const top = (selector: string) =>
            slide.querySelector(selector)!.getBoundingClientRect().top
          const band = slide.querySelector('.verso-process')!.getBoundingClientRect()
          const zone = slide.querySelector('.verso-content-zone')!.getBoundingClientRect()
          return {
            grade: (slide as HTMLElement).dataset.grade,
            title: top('.verso-title'),
            above: (band.top - zone.top) / (zone.height - band.height),
          }
        })
      }
      const steps = await measure(3)
      const pinned = await measure(4)
      expect(steps.grade).toBe('larger')
      expect(steps.above).toBeCloseTo(0.45, 1)
      expect(pinned).toMatchObject({ grade: 'large', above: 0, title: steps.title })
    } finally {
      await browser.close()
    }
  })
  it('names blocks without a size, and keeps full sheets when rendering a few slides', async () => {
    const outDir = join(root, 'partial')
    const full = await snapshotDeck({ projectRoot: root, outDir })
    const sheet = readFileSync(full.sheets[0]!)
    const { sheets, slides } = await snapshotDeck({
      projectRoot: root,
      outDir,
      slideIds: ['blank'],
    })
    expect(sheets).toEqual([join(outDir, 'sheet-partial-1.png')])
    expect(readFileSync(full.sheets[0]!).equals(sheet)).toBe(true)
    expect(existsSync(join(outDir, 'report.json'))).toBe(true)
    expect(slides[0]!.warnings).toContain('Block svg at 0 renders with no visible size.')
    await snapshotDeck({ projectRoot: root, outDir })
    expect(existsSync(sheets[0]!)).toBe(false)
  })
})
