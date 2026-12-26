import { type ResolvedRegistry, renderDeck } from '@starside-io/verso-runtime'
import type { Manifest, Slide } from '@starside-io/verso-schema'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import {
  type PageSize,
  type SlideOverflow,
  fitAndMeasure,
  loadDeckStyles,
  pageHtml,
  startStaticServer,
} from './shared.js'

export const safeFileName = (s: string): string => s.replace(/[^a-zA-Z0-9._-]/g, '_')

export interface SlidePageOptions {
  project: {
    root: string
    manifest: Manifest
    slides: Map<string, Slide>
    registry: ResolvedRegistry
  }
  pathId: string
  size: PageSize
  /** Restrict to these slide ids. Default: every slide of the path. */
  slideIds?: string[]
}

export interface CapturedSlide {
  slide: Slide
  /** 1-based position of the slide in its path. */
  index: number
  png: Uint8Array
}

export interface SlidePageContext {
  browser: Browser
  /** Holds every selected slide, stacked, in deck order. */
  page: Page
  /** Slides that do not fit even at the smallest scale. */
  overflows: SlideOverflow[]
  selected: Array<{ slide: Slide; index: number }>
  /** Show the slides one at a time, screenshot each, and hand it to `fn`. */
  eachSlide: (fn: (captured: CapturedSlide) => Promise<void>) => Promise<void>
}

/**
 * Render the selected slides of a path into a single browser page and run `fn`
 * against it. One browser launch and one page load cover the whole deck.
 */
export const withSlidePage = async (
  { project, pathId, size, slideIds }: SlidePageOptions,
  fn: (ctx: SlidePageContext) => Promise<void>,
): Promise<void> => {
  const { root, manifest, slides, registry } = project
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const all = deck.slides.map((s, i) => ({ ...s, index: i + 1 }))
  for (const id of slideIds ?? []) {
    if (!all.some((s) => s.slide.id === id)) {
      const available = all.map((s) => s.slide.id).join(', ') || '(none)'
      throw new Error(`Slide "${id}" not found in path "${pathId}". Available: ${available}`)
    }
  }
  const selected = slideIds ? all.filter((s) => slideIds.includes(s.slide.id)) : all
  if (selected.length === 0) throw new Error(`Path "${pathId}" has no slides to render.`)

  const html = pageHtml({
    title: `${manifest.title} - ${pathId}`,
    slidesHtml: selected.map((s) => s.html).join('\n'),
    size,
    styles: loadDeckStyles(root, manifest, registry),
  })
  const server = await startStaticServer(root, new Map([[pathId, html]]))
  try {
    const browser = await puppeteer.launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.setViewport({ width: size.width, height: size.height, deviceScaleFactor: 1 })
      await page.goto(`${server.url}/__verso/page/${encodeURIComponent(pathId)}`, {
        waitUntil: 'networkidle0',
      })
      const overflows = await fitAndMeasure(page, pathId, size.height)

      const eachSlide: SlidePageContext['eachSlide'] = async (onSlide) => {
        await page.addStyleTag({
          content: '.verso-slide[data-verso-hidden] { display: none !important; }',
        })
        for (const [i, { slide, index }] of selected.entries()) {
          await page.evaluate(async (current) => {
            document.querySelectorAll('.verso-slide').forEach((el, k) => {
              el.toggleAttribute('data-verso-hidden', k !== current)
            })
            window.scrollTo(0, 0)
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          }, i)
          const png = await page.screenshot({
            type: 'png',
            clip: { x: 0, y: 0, width: size.width, height: size.height },
          })
          await onSlide({ slide, index, png })
        }
      }

      await fn({
        browser,
        page,
        overflows,
        selected: selected.map(({ slide, index }) => ({ slide, index })),
        eachSlide,
      })
    } finally {
      await browser.close()
    }
  } finally {
    server.close()
  }
}
