import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { colorsToCssVars, resolveDeckColors } from '@starside-io/verso-core'
import { type ResolvedRegistry, progressHtml, renderDeck, stageHtml } from '@starside-io/verso-runtime'
import type { Manifest, Slide } from '@starside-io/verso-schema'
import { keepShownDrawings } from '@starside-io/verso-runtime/components'
import puppeteer from 'puppeteer'
import {
  type DeckStyles,
  type PageSize,
  type SIZE_PRESETS,
  type SlideOverflow,
  assertPathExists,
  buildHtmlForPath,
  cspMeta,
  escapeText,
  fileToDataUrl,
  fitAndMeasure,
  loadDeckStyles,
  loadPlayerJs,
  loadProject,
  pageUrl,
  pathFileName,
  printCss,
  printOverflowWarnings,
  resolveSize,
  shownDrawings,
  startStaticServer,
} from './shared.js'
import { safeFileName, withSlidePage } from './slide-page.js'

export type { PageSize, SlideOverflow } from './shared.js'
export { createProjectRegistry, knownIconNames } from './shared.js'
export { findUserConfig, loadUserConfig } from './config.js'
export {
  snapshotDeck,
  MIN_FILL_RATIO,
  MIN_FONT_PX,
  FILL_EXEMPT_LAYOUTS,
  type SnapshotOptions,
  type SnapshotResult,
  type SnapshotSlide,
} from './snapshot.js'

/** True when puppeteer has a Chromium to launch. Lets tests skip cleanly. */
export const isBrowserAvailable = (): boolean => {
  try {
    return existsSync(puppeteer.executablePath())
  } catch {
    return false
  }
}

export interface BuildPdfOptions {
  projectRoot: string
  pathId?: string
  outDir?: string
  size?: keyof typeof SIZE_PRESETS | PageSize
  /** Skip the overflow lines normally printed to stdout. The data is still returned. */
  quiet?: boolean
  /** Set to false to export even when slides do not fit their layouts. */
  validate?: boolean
}

export interface BuildPdfResult {
  files: Array<{ pathId: string; file: string; bytes: number; slides: number }>
  overflows?: SlideOverflow[]
}

export interface BuildPngOptions {
  projectRoot: string
  pathId?: string
  slideId: string
  outDir?: string
  size?: keyof typeof SIZE_PRESETS | PageSize
  /** Skip the overflow lines normally printed to stdout. The data is still returned. */
  quiet?: boolean
  /** Set to false to export even when slides do not fit their layouts. */
  validate?: boolean
}

export interface BuildPngResult {
  pathId: string
  slideId: string
  file: string
  bytes: number
  overflows?: SlideOverflow[]
}

export interface BuildPngsOptions extends Omit<BuildPngOptions, 'slideId'> {
  /** Render only these slides. Default: every slide of the path. */
  slideIds?: string[]
}

export interface BuildPngsResult {
  pathId: string
  files: Array<{ pathId: string; slideId: string; file: string; bytes: number }>
  overflows?: SlideOverflow[]
}

/** Export slides of one path as PNG files, launching the browser once. */
export const buildPngs = async (options: BuildPngsOptions): Promise<BuildPngsResult> => {
  const project = await loadProject(options.projectRoot, { validate: options.validate })
  const { root, manifest } = project
  const size = resolveSize(options.size)
  const pathId = options.pathId ?? Object.keys(manifest.paths)[0] ?? 'full'
  assertPathExists(manifest, pathId)
  const outDir = resolve(options.outDir ? options.outDir : join(root, 'dist'))
  mkdirSync(outDir, { recursive: true })

  const files: BuildPngsResult['files'] = []
  const overflows: SlideOverflow[] = []
  await withSlidePage({ project, pathId, size, slideIds: options.slideIds }, async (ctx) => {
    overflows.push(...ctx.overflows)
    await ctx.eachSlide(async ({ slide, png }) => {
      const file = join(outDir, `${pathFileName(pathId)}-${safeFileName(slide.id)}.png`)
      writeFileSync(file, png)
      files.push({ pathId, slideId: slide.id, file, bytes: png.byteLength })
    })
  })
  if (!options.quiet) printOverflowWarnings(overflows, size.height)
  return { pathId, files, ...(overflows.length ? { overflows } : {}) }
}

/** Export a single slide as a PNG file. */
export const buildPng = async (options: BuildPngOptions): Promise<BuildPngResult> => {
  const { slideId, ...rest } = options
  const result = await buildPngs({ ...rest, slideIds: [slideId] })
  return {
    ...result.files[0]!,
    ...(result.overflows ? { overflows: result.overflows } : {}),
  }
}

export interface BuildHtmlOptions {
  projectRoot: string
  pathId?: string
  outDir?: string
  size?: keyof typeof SIZE_PRESETS | PageSize
  /** Skip the overflow lines normally printed to stdout. The data is still returned. */
  quiet?: boolean
  /** Set to false to export even when slides do not fit their layouts. */
  validate?: boolean
  inlineImages?: boolean
}

export interface BuildHtmlResult {
  files: Array<{ pathId: string; file: string; bytes: number; slides: number }>
  overflows?: SlideOverflow[]
}

const fetchAsDataUrl = async (url: string): Promise<string | null> => {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    // The type is written into an attribute, and the server picks it.
    const ct = res.headers.get('content-type')?.split(';')[0]?.trim() ?? ''
    if (!/^image\/[\w.+-]+$/.test(ct)) return null
    const buf = Buffer.from(await res.arrayBuffer())
    return `data:${ct};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
const unescapeAttr = (s: string): string =>
  s.replace(/&(amp|lt|gt|quot|#39);/g, (_, name: string) => ENTITIES[name] as string)

const inlineImageSrcs = async (html: string, root: string): Promise<string> => {
  const refs = new Set<string>()
  // Pictures only. An embed has to keep its address.
  const srcRe = /(<img\b[^>]*?\ssrc=)(?:"([^"]+)"|'([^']+)')/g
  let m: RegExpExecArray | null
  while ((m = srcRe.exec(html)) !== null) {
    const ref = unescapeAttr(m[2] ?? m[3]!)
    if (ref.startsWith('data:')) continue
    refs.add(ref)
  }
  const cache = new Map<string, string>()
  for (const ref of refs) {
    let dataUrl: string | null = null
    if (/^https?:\/\//i.test(ref)) {
      dataUrl = await fetchAsDataUrl(ref)
    } else {
      dataUrl = fileToDataUrl(root, ref)
    }
    if (dataUrl) cache.set(ref, dataUrl)
  }
  return html.replace(srcRe, (full, before, a, b) => {
    const replaced = cache.get(unescapeAttr(a ?? b))
    return replaced ? `${before}"${replaced}"` : full
  })
}

const viewerCss = (size: PageSize): string => `${printCss(size)}
html, body { height: 100%; overflow: hidden; background: var(--color-background); }
.verso-deck { position: fixed; inset: 0; background: var(--color-background); }
/* Printing the page from a browser puts every slide on its own sheet. */
@media print {
  html, body { height: auto; overflow: visible; }
  .verso-deck, .verso-viewport, .verso-stage {
    position: static; width: auto; height: auto; overflow: visible; transform: none;
  }
  .verso-deck .verso-stage > .verso-slide { display: flex; }
}
`

// The bundled italic is only worth its size when a slide uses it.
const dropUnusedItalic = (css: string, slidesHtml: string): string =>
  /<(em|i)\b|font-style:\s*italic/i.test(slidesHtml)
    ? css
    : css.replace(/@font-face\s*\{[^}]*?font-style:\s*italic;[^}]*\}/g, '')

const buildSelfContainedHtml = (
  manifest: Manifest,
  slides: Map<string, Slide>,
  registry: ResolvedRegistry,
  pathId: string,
  size: PageSize,
  styles: DeckStyles,
  shownDrawings: readonly (string | null)[],
): { html: string; slideCount: number } => {
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const slidesHtml = keepShownDrawings(
    deck.slides.map((s) => s.html).join('\n'),
    shownDrawings,
  )
  const total = deck.slides.length
  // The letterbox around the stage takes the resolved deck background.
  const deckVars = Object.entries(colorsToCssVars(resolveDeckColors(deck.theme, manifest)))
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
  const script = `${loadPlayerJs()}\nVersoPlayer.start()`

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
${cspMeta(script, styles.projectCss)}
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeText(`${manifest.title} - ${pathId}`)}</title>
<style>${dropUnusedItalic(styles.layoutsCss, slidesHtml + styles.projectCss)}</style>
<style>${styles.fontCss}</style>
<style>${viewerCss(size)}</style>
<style>${styles.projectCss}</style>
</head>
<body style="${escapeText(deckVars).replace(/"/g, '&quot;')}">
<div class="verso-deck">${stageHtml(slidesHtml, size)}${progressHtml(1, total, !manifest.footer)}</div>
<script>${script}</script>
</body>
</html>`
  return { html, slideCount: total }
}

export const buildHtml = async (options: BuildHtmlOptions): Promise<BuildHtmlResult> => {
  const { root, manifest, slides, registry } = await loadProject(options.projectRoot, {
    validate: options.validate,
  })
  const outDir = resolve(options.outDir ? options.outDir : join(root, 'dist'))
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })

  const size = resolveSize(options.size)

  const allPathIds = Object.keys(manifest.paths)
  const pathIds = options.pathId ? [options.pathId] : allPathIds.length ? allPathIds : ['full']
  if (options.pathId) assertPathExists(manifest, options.pathId)

  const styles = loadDeckStyles(root, manifest, registry)
  const inline = options.inlineImages !== false

  const results: BuildHtmlResult['files'] = []
  // Load each path's slides into a real browser first, on the page the PDF
  // export uses. It tells which slides overflow and which drawing of each chart
  // shows, so that the file carries only that one.
  const measureHtmlByPath = new Map<string, string>()
  for (const pathId of pathIds) {
    const { html } = buildHtmlForPath(manifest, slides, registry, pathId, size, styles)
    measureHtmlByPath.set(pathId, html)
  }
  const { overflows, drawings } = await measurePaths(root, measureHtmlByPath, pathIds, size)

  for (const pathId of pathIds) {
    const { html: rawHtml, slideCount } = buildSelfContainedHtml(
      manifest,
      slides,
      registry,
      pathId,
      size,
      styles,
      drawings.get(pathId) ?? [],
    )
    const html = inline ? await inlineImageSrcs(rawHtml, root) : rawHtml
    const file = join(outDir, `${pathFileName(pathId)}.html`)
    writeFileSync(file, html)
    results.push({ pathId, file, bytes: Buffer.byteLength(html, 'utf-8'), slides: slideCount })
  }

  if (!options.quiet) printOverflowWarnings(overflows, size.height)
  return { files: results, overflows: overflows.length ? overflows : undefined }
}

/**
 * Spin up the static server + puppeteer once and walk each path's HTML to
 * collect overflow reports and the visible drawing of every chart.
 */
const measurePaths = async (
  root: string,
  htmlByPath: Map<string, string>,
  pathIds: string[],
  size: PageSize,
): Promise<{ overflows: SlideOverflow[]; drawings: Map<string, (string | null)[]> }> => {
  const overflows: SlideOverflow[] = []
  const drawings = new Map<string, (string | null)[]>()
  if (pathIds.length === 0) return { overflows, drawings }
  const server = await startStaticServer(root, htmlByPath)
  const browser = await puppeteer.launch({ headless: true })
  try {
    for (const pathId of pathIds) {
      const page = await browser.newPage()
      await page.setViewport({ width: size.width, height: size.height })
      await page.goto(pageUrl(server, pathId), {
        waitUntil: 'networkidle0',
      })
      overflows.push(...(await fitAndMeasure(page, pathId, size.height)))
      drawings.set(pathId, await shownDrawings(page))
      await page.close()
    }
  } finally {
    await browser.close()
    server.close()
  }
  return { overflows, drawings }
}

export const buildPdf = async (options: BuildPdfOptions): Promise<BuildPdfResult> => {
  const { root, manifest, slides, registry } = await loadProject(options.projectRoot, {
    validate: options.validate,
  })
  const outDir = resolve(options.outDir ? options.outDir : join(root, 'dist'))
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })

  const size = resolveSize(options.size)

  const allPathIds = Object.keys(manifest.paths)
  const pathIds = options.pathId ? [options.pathId] : allPathIds.length ? allPathIds : ['full']
  if (options.pathId) assertPathExists(manifest, options.pathId)

  const styles = loadDeckStyles(root, manifest, registry)

  const htmlByPath = new Map<string, string>()
  const slideCounts = new Map<string, number>()
  for (const pathId of pathIds) {
    const { html, slideCount } = buildHtmlForPath(
      manifest,
      slides,
      registry,
      pathId,
      size,
      styles,
    )
    htmlByPath.set(pathId, html)
    slideCounts.set(pathId, slideCount)
    if (process.env.VERSO_BUILD_DEBUG) {
      writeFileSync(join(outDir, `_debug-${pathFileName(pathId)}.html`), html)
    }
  }

  const server = await startStaticServer(root, htmlByPath)
  const browser = await puppeteer.launch({ headless: true })
  const results: BuildPdfResult['files'] = []
  const overflows: SlideOverflow[] = []
  try {
    for (const pathId of pathIds) {
      const page = await browser.newPage()
      await page.setViewport({ width: size.width, height: size.height })
      await page.goto(pageUrl(server, pathId), {
        waitUntil: 'networkidle0',
      })
      // Shrink slides that need it, and collect the ones that still overflow:
      // clipped content would otherwise only surface when the PDF is opened.
      const pageOverflows = await fitAndMeasure(page, pathId, size.height)
      overflows.push(...pageOverflows)
      // Use CSS pixels at 96 DPI for the page size. Puppeteer treats unitless
      // numbers as inches, so we must include the px unit explicitly.
      const buf = await page.pdf({
        width: `${size.width}px`,
        height: `${size.height}px`,
        printBackground: true,
        scale: 1,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
        pageRanges: '',
      })
      const file = join(outDir, `${pathFileName(pathId)}.pdf`)
      writeFileSync(file, buf)
      results.push({
        pathId,
        file,
        bytes: buf.byteLength,
        slides: slideCounts.get(pathId) ?? 0,
      })
      await page.close()
    }
  } finally {
    await browser.close()
    server.close()
  }

  if (!options.quiet) printOverflowWarnings(overflows, size.height)
  return { files: results, overflows: overflows.length ? overflows : undefined }
}
