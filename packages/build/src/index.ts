import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { colorsToCssVars, resolveDeckColors, resolveThemeRef } from '@starside-io/verso-core'
import { type ResolvedRegistry, renderDeck } from '@starside-io/verso-runtime'
import type { Manifest, Slide } from '@starside-io/verso-schema'
import puppeteer from 'puppeteer'
import {
  type PageSize,
  type SIZE_PRESETS,
  type SlideOverflow,
  assertPathExists,
  buildHtmlForPath,
  loadLayoutsCss,
  loadProject,
  loadProjectCss,
  measureOverflows,
  printOverflowWarnings,
  resolveSize,
  startStaticServer,
} from './shared.js'
import { safeFileName, withSlidePage } from './slide-page.js'

export type { PageSize, SlideOverflow } from './shared.js'
export { createProjectRegistry } from './shared.js'
export { findUserConfig, loadUserConfig } from './config.js'
export {
  snapshotDeck,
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
    overflows.push(...(await measureOverflows(ctx.page, pathId, size.height)))
    await ctx.eachSlide(async ({ slide, png }) => {
      const file = join(outDir, `${pathId}-${safeFileName(slide.id)}.png`)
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

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
}

const fetchAsDataUrl = async (url: string): Promise<string | null> => {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    const ct = res.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream'
    return `data:${ct};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

const fileToDataUrl = (root: string, ref: string): string | null => {
  const stripped = ref.replace(/^\/+/, '')
  const filePath = resolve(root, stripped)
  if (!filePath.startsWith(root)) return null
  if (!existsSync(filePath)) return null
  const buf = readFileSync(filePath)
  const mime = MIME_BY_EXT[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
  return `data:${mime};base64,${buf.toString('base64')}`
}

const inlineImageSrcs = async (html: string, root: string): Promise<string> => {
  const refs = new Set<string>()
  const srcRe = /\bsrc=["']([^"']+)["']/g
  let m: RegExpExecArray | null
  while ((m = srcRe.exec(html)) !== null) {
    const ref = m[1]!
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
  return html.replace(srcRe, (full, ref) => {
    const replaced = cache.get(ref)
    return replaced ? full.replace(ref, replaced) : full
  })
}

const viewerCss = (size: PageSize): string => `
html, body {
  margin: 0;
  padding: 0;
  height: 100%;
  background: var(--color-background, var(--color-classic, #111));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;
}
.verso-deck {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--color-background, var(--color-classic, #111));
}
.verso-deck-stage {
  position: absolute;
  top: 50%;
  left: 50%;
  width: ${size.width}px;
  height: ${size.height}px;
  transform-origin: center center;
  /* JS sets transform: translate(-50%, -50%) scale(...) */
}
.verso-slide {
  width: ${size.width}px;
  height: ${size.height}px;
  min-height: ${size.height}px;
  max-height: ${size.height}px;
  padding: 2.5rem 3rem;
  box-sizing: border-box;
  background: var(--color-background, var(--color-classic, #fff));
  color: var(--color-foreground, #1c1c1c);
  display: none;
  flex-direction: column;
  overflow: hidden;
  position: absolute;
  top: 0;
  left: 0;
}
.verso-slide.is-current { display: flex; }
.verso-html-progress {
  position: fixed;
  bottom: 0.75rem;
  right: 1rem;
  font-size: 0.85rem;
  color: var(--color-foreground, #444);
  opacity: 0.55;
  font-variant-numeric: tabular-nums;
  z-index: 10;
  pointer-events: none;
}
`

const viewerScript = (total: number, width: number, height: number): string => `
(function(){
  const total = ${total};
  const W = ${width};
  const H = ${height};
  const slides = Array.from(document.querySelectorAll('.verso-slide'));
  const stage = document.querySelector('.verso-deck-stage');
  const progress = document.getElementById('verso-html-progress');
  let i = 0;
  const fit = () => {
    if (!stage) return;
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  };
  const update = () => {
    slides.forEach((s, k) => s.classList.toggle('is-current', k === i));
    if (progress) progress.textContent = (i + 1) + ' / ' + total;
    if (history.replaceState) history.replaceState(null, '', '#' + (i + 1));
  };
  const fromHash = () => {
    const h = parseInt((location.hash || '').slice(1), 10);
    if (!isNaN(h) && h >= 1 && h <= total) i = h - 1;
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { i = Math.min(total - 1, i + 1); update(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { i = Math.max(0, i - 1); update(); e.preventDefault(); }
    else if (e.key === 'Home') { i = 0; update(); }
    else if (e.key === 'End') { i = total - 1; update(); }
  });
  window.addEventListener('hashchange', () => { fromHash(); update(); });
  window.addEventListener('resize', fit);
  fromHash();
  update();
  fit();
})();
`

const buildSelfContainedHtml = (
  manifest: Manifest,
  slides: Map<string, Slide>,
  registry: ResolvedRegistry,
  pathId: string,
  size: PageSize,
  layoutsCss: string,
  projectCss: string,
): { html: string; slideCount: number } => {
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const slidesHtml = deck.slides.map((s) => s.html).join('\n')

  // Inject the resolved deck colors as CSS vars on body so the letterboxing
  // background matches the slide background instead of falling back to black.
  const theme = resolveThemeRef({ manifest, registry: registry.themes })
  const deckVars = Object.entries(colorsToCssVars(resolveDeckColors(theme, manifest)))
    .map(([k, v]) => `${k}:${v}`)
    .join(';')

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${manifest.title} - ${pathId}</title>
<style>${layoutsCss}</style>
<style>${projectCss}</style>
<style>${viewerCss(size)}</style>
</head>
<body style="${deckVars}">
<div class="verso-deck"><div class="verso-deck-stage">${slidesHtml}</div></div>
<div class="verso-html-progress" id="verso-html-progress"></div>
<script>${viewerScript(deck.slides.length, size.width, size.height)}</script>
</body>
</html>`
  return { html, slideCount: deck.slides.length }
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

  const layoutsCss = loadLayoutsCss()
  const projectCss = loadProjectCss(root)
  const inline = options.inlineImages !== false

  const results: BuildHtmlResult['files'] = []
  // For overflow detection we need to load each path's slides into a real
  // browser. We reuse the print-style HTML (all slides flowed vertically with
  // the print CSS), which mirrors how the PDF export measures content.
  const measureHtmlByPath = new Map<string, string>()
  for (const pathId of pathIds) {
    const { html: rawHtml, slideCount } = buildSelfContainedHtml(
      manifest,
      slides,
      registry,
      pathId,
      size,
      layoutsCss,
      projectCss,
    )
    const html = inline ? await inlineImageSrcs(rawHtml, root) : rawHtml
    const file = join(outDir, `${pathId}.html`)
    writeFileSync(file, html)
    results.push({ pathId, file, bytes: Buffer.byteLength(html, 'utf-8'), slides: slideCount })

    const { html: printHtml } = buildHtmlForPath(
      manifest,
      slides,
      registry,
      pathId,
      size,
      layoutsCss,
      projectCss,
    )
    measureHtmlByPath.set(pathId, printHtml)
  }

  const overflows = await measureOverflowsForPaths(root, measureHtmlByPath, pathIds, size)
  if (!options.quiet) printOverflowWarnings(overflows, size.height)
  return { files: results, overflows: overflows.length ? overflows : undefined }
}

/**
 * Spin up the static server + puppeteer once and walk each path's HTML to
 * collect overflow reports. Used by `buildHtml` (and could be reused by any
 * other write-then-measure target).
 */
const measureOverflowsForPaths = async (
  root: string,
  htmlByPath: Map<string, string>,
  pathIds: string[],
  size: PageSize,
): Promise<SlideOverflow[]> => {
  if (pathIds.length === 0) return []
  const server = await startStaticServer(root, htmlByPath)
  const browser = await puppeteer.launch({ headless: true })
  const out: SlideOverflow[] = []
  try {
    for (const pathId of pathIds) {
      const page = await browser.newPage()
      await page.setViewport({ width: size.width, height: size.height })
      await page.goto(`${server.url}/__verso/page/${encodeURIComponent(pathId)}`, {
        waitUntil: 'networkidle0',
      })
      out.push(...(await measureOverflows(page, pathId, size.height)))
      await page.close()
    }
  } finally {
    await browser.close()
    server.close()
  }
  return out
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

  const layoutsCss = loadLayoutsCss()
  const projectCss = loadProjectCss(root)

  const htmlByPath = new Map<string, string>()
  const slideCounts = new Map<string, number>()
  for (const pathId of pathIds) {
    const { html, slideCount } = buildHtmlForPath(
      manifest,
      slides,
      registry,
      pathId,
      size,
      layoutsCss,
      projectCss,
    )
    htmlByPath.set(pathId, html)
    slideCounts.set(pathId, slideCount)
    if (process.env.VERSO_BUILD_DEBUG) {
      writeFileSync(join(outDir, `_debug-${pathId}.html`), html)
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
      await page.goto(`${server.url}/__verso/page/${encodeURIComponent(pathId)}`, {
        waitUntil: 'networkidle0',
      })
      // Overflow detection: measure each rendered slide before we rasterize.
      // The print CSS clips content past `size.height`, so silent overflow
      // would otherwise only surface when the author opens the PDF.
      const pageOverflows = await measureOverflows(page, pathId, size.height)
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
      const file = join(outDir, `${pathId}.pdf`)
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
