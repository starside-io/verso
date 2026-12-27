import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Browser } from 'puppeteer'
import { type BlockRef, MIN_CHART_HEIGHT, measureSlides } from './metrics.js'
import { assertPathExists, loadProject, resolveSize } from './shared.js'
import { safeFileName, withSlidePage } from './slide-page.js'

const THUMB_WIDTH = 640
const SLIDES_PER_SHEET = 12
export const MIN_FILL_RATIO = 0.15
export const MIN_FONT_PX = 18

/** Layouts that are sparse by design, so a low fill ratio is not a defect. */
export const FILL_EXEMPT_LAYOUTS = new Set([
  'agenda',
  'cover',
  'section',
  'hero',
  'chapter',
  'closing',
  'title-only',
  'quote',
  'big-number',
  'callout-banner',
])

export interface SnapshotOptions {
  projectRoot: string
  /** Default: the `full` path when the deck declares one, else its first path. */
  pathId?: string
  /** Default: `<project>/dist/snapshot/<pathId>`. */
  outDir?: string
  slideIds?: string[]
  /** Contact sheet columns. Default 4. */
  cols?: number
}

export interface SnapshotSlide {
  id: string
  /** 1-based position in the path. */
  index: number
  layout: string
  file: string
  overflowPx: number
  /** The block that sticks out furthest. Null when the slide fits, or the title is too long. */
  overflowBlock: BlockRef | null
  fillRatio: number
  minFontPx: number | null
  /** Words in the title and the blocks. */
  wordCount: number
  /** Scale the slide was shrunk to so its content fits. 1 when untouched. */
  fitScale: number
  warnings: string[]
}

export interface SnapshotResult {
  sheets: string[]
  slides: SnapshotSlide[]
}

const describe = ({ type, path }: BlockRef): string => `${type} at ${path}`

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const percent = (ratio: number): string => `${Math.round(ratio * 100)}%`

/** Compose thumbnails into one labelled grid image. */
const renderSheet = async (
  browser: Browser,
  slides: SnapshotSlide[],
  cols: number,
): Promise<Uint8Array> => {
  const cells = slides.map((s) => {
    const src = `data:image/png;base64,${readFileSync(s.file).toString('base64')}`
    const note =
      s.overflowPx > 0
        ? `<span class="over">overflows by ${s.overflowPx}px</span>`
        : s.fitScale < 1
          ? `<span class="shrunk">shrunk to ${percent(s.fitScale)}</span>`
          : ''
    return `<figure class="${s.overflowPx > 0 ? 'is-over' : ''}">
<img src="${src}" />
<figcaption><b>${s.index}.</b> <span class="id">${escapeHtml(s.id)}</span>
<div class="meta">${escapeHtml(s.layout)}${note}</div></figcaption></figure>`
  })
  const columns = Math.min(cols, slides.length)
  const html = `<!DOCTYPE html><meta charset="utf-8" /><style>
body { margin: 0; padding: 24px; background: #fff; color: #111;
  font: 28px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  display: grid; gap: 28px 24px; width: max-content;
  grid-template-columns: repeat(${columns}, ${THUMB_WIDTH}px); }
figure { margin: 0; min-width: 0; }
img { display: block; width: 100%; outline: 2px solid #b5b5b5; }
.is-over img { outline: 8px solid #d40000; }
figcaption { padding-top: 14px; overflow-wrap: anywhere; }
.id { font-weight: 600; }
.meta { color: #555; }
.over { color: #d40000; font-weight: 700; margin-left: 16px; }
.shrunk { color: #8a5a00; margin-left: 16px; }
</style>${cells.join('\n')}`

  const page = await browser.newPage()
  try {
    await page.setViewport({ width: columns * (THUMB_WIDTH + 24) + 24, height: 100 })
    await page.setContent(html, { waitUntil: 'load' })
    return await page.screenshot({ type: 'png', fullPage: true })
  } finally {
    await page.close()
  }
}

/**
 * Render a path to PNGs plus labelled contact sheets, and measure each slide.
 * Writes `<nn>-<slideId>.png`, `sheet-<n>.png` and `report.json` to `outDir`.
 * With `slideIds` the sheets and the report are named `sheet-partial-<n>.png`
 * and `report-partial.json`, so those of the last full run stay in place.
 */
export const snapshotDeck = async (options: SnapshotOptions): Promise<SnapshotResult> => {
  const project = await loadProject(options.projectRoot)
  const pathIds = Object.keys(project.manifest.paths)
  const pathId = options.pathId ?? (pathIds.includes('full') ? 'full' : (pathIds[0] ?? 'full'))
  assertPathExists(project.manifest, pathId)
  const outDir = options.outDir
    ? resolve(options.outDir)
    : join(project.root, 'dist', 'snapshot', safeFileName(pathId))
  mkdirSync(outDir, { recursive: true })

  const suffix = options.slideIds ? '-partial' : ''
  const result: SnapshotResult = { sheets: [], slides: [] }
  await withSlidePage(
    { project, pathId, size: resolveSize('16:9'), slideIds: options.slideIds },
    async ({ browser, page, eachSlide }) => {
      const metrics = await measureSlides(page)
      await eachSlide(async ({ slide, index, png }) => {
        const file = join(outDir, `${String(index).padStart(2, '0')}-${safeFileName(slide.id)}.png`)
        writeFileSync(file, png)

        const { overflowXPx, invisibleBlocks, stretchedLists, flatCharts, ...m } = metrics[result.slides.length]!
        const warnings: string[] = []
        if (m.overflowPx > 0) {
          const what = m.overflowBlock ? ` (${describe(m.overflowBlock)})` : ''
          warnings.push(`Content overflows the slide by ${m.overflowPx}px${what}.`)
        }
        for (const block of invisibleBlocks) {
          warnings.push(`Block ${describe(block)} renders with no visible size.`)
        }
        if (m.overflowPx === 0 && m.fitScale < 1) {
          warnings.push(
            `Text was shrunk to ${percent(m.fitScale)} to fit. Cut content or split the slide.`,
          )
        }
        if (overflowXPx > 0) warnings.push(`Text runs ${overflowXPx}px past the slide's side edge.`)
        if (m.fillRatio < MIN_FILL_RATIO && !FILL_EXEMPT_LAYOUTS.has(slide.layout)) {
          warnings.push(`Content fills only ${percent(m.fillRatio)} of the slide.`)
        }
        for (const block of stretchedLists) {
          warnings.push(
            `Stretched list (${describe(block)}): one-line items stand further apart than twice their height.`,
          )
        }
        for (const chart of flatCharts) {
          warnings.push(
            `Chart too flat (${describe(chart)}): its drawing is ${chart.heightPx}px high, below the ${MIN_CHART_HEIGHT}px minimum.`,
          )
        }
        if (m.minFontPx !== null && m.minFontPx < MIN_FONT_PX) {
          warnings.push(`Smallest text is ${m.minFontPx}px, below the ${MIN_FONT_PX}px minimum.`)
        }
        result.slides.push({ id: slide.id, index, layout: slide.layout, file, ...m, warnings })
      })

      // Last run's sheets must not outlive the slides they show. A full run
      // also makes partial ones obsolete. Only touch a directory that a previous
      // snapshot marked with its report.
      const stale = options.slideIds
        ? /^sheet-partial-\d+\.png$/
        : /^(sheet-(partial-)?\d+\.png|report-partial\.json)$/
      if (existsSync(join(outDir, 'report.json')) || existsSync(join(outDir, 'report-partial.json'))) {
        for (const f of readdirSync(outDir)) {
          if (stale.test(f)) rmSync(join(outDir, f))
        }
      }
      for (let i = 0; i < result.slides.length; i += SLIDES_PER_SHEET) {
        const batch = result.slides.slice(i, i + SLIDES_PER_SHEET)
        const file = join(outDir, `sheet${suffix}-${result.sheets.length + 1}.png`)
        writeFileSync(file, await renderSheet(browser, batch, options.cols ?? 4))
        result.sheets.push(file)
      }
    },
  )
  writeFileSync(join(outDir, `report${suffix}.json`), `${JSON.stringify(result, null, 2)}\n`)
  return result
}
