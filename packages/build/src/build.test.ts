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
      expect(steps.above).toBeGreaterThan(0.1)
      expect(steps.above).toBeLessThan(0.46)
      expect(pinned).toMatchObject({ grade: 'large', above: 0, title: steps.title })
    } finally {
      await browser.close()
    }
  })
  it('starts bodies on one line, sets opening rules level and warns about flat charts', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'verso-start-'))
    try {
      mkdirSync(join(dir, 'slides'))
      const write = (id: string, layout: string, slots: unknown) =>
        writeFileSync(join(dir, `slides/${id}.json`), JSON.stringify({ id, title: id, layout, slots }))
      const heading = { type: 'heading', level: 3, text: 'Why' }
      const bullets = { type: 'bullets', items: ['One point', 'Another point', 'A third', 'The last'] }
      const years = ['2027', '2028', '2029', '2030']
      const table = (rows: number, extra = {}) => ({
        type: 'table',
        columns: [
          { label: 'Site', width: '20%' },
          ...years.map((label) => ({ label, width: '20%', align: 'center' })),
        ],
        rows: Array.from({ length: rows }, (_, i) => [`Row ${i}`, '1', '2', '3', '4']),
        ...extra,
      })
      const chart = {
        type: 'chart',
        kind: 'column',
        title: 'Cash',
        categories: years,
        series: [{ name: 'Cash', values: [1, 2, 3, 4] }],
        label_width: '20%',
      }
      write('short', 'three-col', {
        left: [heading, bullets],
        center: [heading, bullets],
        right: [heading, bullets],
      })
      write('split', 'one-third-left', { left: [heading, bullets], right: [table(6)] })
      write('stacked', 'content', { body: [chart, table(8, { density: 'compact' })] })
      write('banded', 'content', { body: [table(3, { highlight_rows: [1] })] })
      const order = ['short', 'split', 'stacked', 'banded']
      writeFileSync(
        join(dir, 'deck.json'),
        JSON.stringify({ title: 'Start', theme: 'verso-slate', slide_order: order }),
      )
      const { slides } = await snapshotDeck({ projectRoot: dir, outDir: join(dir, 'shots') })
      expect(slides.map((s) => s.warnings.join())).toEqual([
        '',
        '',
        expect.stringMatching(/^Chart too flat \(chart at body:0\): its drawing is \d+px high/),
        '',
      ])
      expect(slides.every((s) => s.fitScale === 1)).toBe(true)

      const { files } = await buildHtml({ projectRoot: dir, quiet: true })
      const browser = await puppeteer.launch({ headless: true })
      try {
        const page = await browser.newPage()
        await page.setViewport({ width: 1920, height: 1080 })
        const boxes = async (n: number, selector: string) => {
          await page.goto(`${pathToFileURL(files[0]!.file).href}#${n}`, { waitUntil: 'networkidle0' })
          await page.reload({ waitUntil: 'networkidle0' })
          return page.$$eval(`.verso-slide.is-current ${selector}`, (els) =>
            els.map((el) => {
              const { left, right, top, bottom } = el.getBoundingClientRect()
              return { left, right, top, bottom }
            }),
          )
        }
        const [first] = await boxes(1, '[data-block="heading"]')
        const [rule, header] = await boxes(2, ':is([data-block="heading"], thead tr)')
        expect(first!.top).toBeCloseTo(rule!.top, 0)
        expect(Math.abs(rule!.bottom - header!.bottom)).toBeLessThan(1)
        // Under a title of its own the chart still spans the columns of the table.
        const [plot] = await boxes(3, '.verso-chart-svg')
        const [years] = await boxes(3, 'thead th:nth-child(2)')
        const [table] = await boxes(3, 'table')
        expect(Math.abs(plot!.left - years!.left)).toBeLessThan(1)
        expect(Math.abs(plot!.right - table!.right)).toBeLessThan(1)
        expect(plot!.bottom).toBeLessThanOrEqual(table!.top)
      } finally {
        await browser.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('lines up the rows of columns that are built alike, and leaves others alone', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'verso-rows-'))
    try {
      mkdirSync(join(dir, 'slides'))
      const long = 'A much longer point that is certain to wrap over two lines in a narrow column'
      const heading = { type: 'heading', level: 3, text: 'Name' }
      const list = (...items: string[]) => ({ type: 'bullets', items })
      const write = (id: string, layout: string, slots: unknown) =>
        writeFileSync(join(dir, `slides/${id}.json`), JSON.stringify({ id, title: id, layout, slots }))
      write('alike', 'two-col', {
        left: [heading, list(long, 'Short', 'Short')],
        right: [heading, list('Short', long, 'Short')],
      })
      const card = (header: string, items: string[]) => ({
        type: 'card',
        header,
        content: [list(...items)],
      })
      write('cards', 'three-col', {
        left: [card('One', [long, 'Short'])],
        center: [card('A heading that needs more than one line', ['Short', 'Short'])],
        right: [card('Three', ['Short', long])],
      })
      write('differ', 'two-col', {
        left: [heading, list(long, 'Short')],
        right: [list('Short', 'Short'), heading],
      })
      writeFileSync(
        join(dir, 'deck.json'),
        JSON.stringify({ title: 'Rows', theme: 'verso-slate', slide_order: ['alike', 'cards', 'differ'] }),
      )
      const { files } = await buildHtml({ projectRoot: dir, quiet: true })
      const browser = await puppeteer.launch({ headless: true })
      try {
        const page = await browser.newPage()
        // Rows are measured on a scaled stage too.
        await page.setViewport({ width: 960, height: 540 })
        await page.goto(pathToFileURL(files[0]!.file).href, { waitUntil: 'networkidle0' })
        const tops = () =>
          page.$$eval('.verso-slide.is-current .verso-col', (cols) =>
            cols.map((col) =>
              Array.from(col.querySelectorAll('li'), (li) => li.getBoundingClientRect().top),
            ),
          )
        for (let slide = 0; slide < 2; slide++) {
          const [first, ...rest] = await tops()
          for (const col of rest) {
            col.forEach((top, i) => expect(Math.abs(top - first![i]!)).toBeLessThan(1.5))
          }
          await page.keyboard.press('ArrowRight')
        }
        expect(
          await page.$$eval('.verso-slide.is-current [data-row-fill]', (els) => els.length),
        ).toBe(0)
      } finally {
        await browser.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('exports each chart once, in the drawing that shows', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'verso-chart-'))
    try {
      mkdirSync(join(dir, 'slides'))
      const chart = {
        type: 'chart',
        kind: 'column',
        categories: ['A', 'B'],
        series: [{ values: [1, 2] }],
      }
      writeFileSync(
        join(dir, 'slides/pair.json'),
        JSON.stringify({ id: 'pair', title: 'Pair', layout: 'two-col', content: [chart, chart] }),
      )
      // Several slides of charts in one page used to crash Chrome.
      writeFileSync(
        join(dir, 'slides/side.json'),
        JSON.stringify({
          id: 'side',
          title: 'Side',
          layout: 'one-third-right',
          source: 'Test',
          slots: {
            left: [{ ...chart, title: 'Chart' }],
            right: [
              { type: 'heading', level: 3, text: 'What it means' },
              { type: 'text', text: 'Some words about the chart, over two or three lines.' },
            ],
          },
        }),
      )
      writeFileSync(
        join(dir, 'deck.json'),
        JSON.stringify({ title: 'Charts', theme: 'verso-slate', slide_order: ['side', 'pair'] }),
      )
      const { files } = await buildHtml({ projectRoot: dir, quiet: true })
      expect(readFileSync(files[0]!.file, 'utf-8').match(/<svg class="verso-chart-svg"/g)).toHaveLength(3)
      const browser = await puppeteer.launch({ headless: true })
      try {
        const page = await browser.newPage()
        await page.goto(pathToFileURL(files[0]!.file).href, { waitUntil: 'networkidle0' })
        const shares = await page.$$eval('.is-current .verso-chart-svg', (svgs) =>
          svgs.map((svg) => {
            const plot = svg.parentElement!.getBoundingClientRect()
            const ink = svg.querySelector('line')!.getBoundingClientRect()
            return ink.width / plot.width
          }),
        )
        for (const share of shares) expect(share).toBeCloseTo(1, 2)
      } finally {
        await browser.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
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
