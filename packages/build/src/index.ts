import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { colorsToCssVars, resolveDeckColors, resolveThemeRef } from '@starside-io/verso-core'
import { Manifest, Slide, Theme } from '@starside-io/verso-schema'
import {
  buildRegistry,
  formatIssues,
  isBlockingIssue,
  renderDeck,
  setIconResolver,
  type VersoConfig,
  validateDeck,
} from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import { builtInLayouts } from '@starside-io/verso-layouts'
import { builtInThemes } from '@starside-io/verso-themes'
import puppeteer from 'puppeteer'

const here = dirname(fileURLToPath(import.meta.url))

/**
 * Install a synchronous resolver that reads Phosphor SVGs from disk. Used by
 * every build target (PDF, HTML, PNG) so the renderer can inline SVGs in the
 * snapshot puppeteer rasterizes. Resolved lazily: the first lookup walks up
 * from this file to find `@phosphor-icons/core`; subsequent lookups read
 * straight from the cached package root.
 *
 * Returning null on a missing icon is fine: the runtime falls back to an
 * empty placeholder span, which keeps the slide laid out without throwing.
 */
let phosphorRoot: string | null | undefined
const findPhosphorRoot = (): string | null => {
  if (phosphorRoot !== undefined) return phosphorRoot
  let dir = here
  while (dir !== '/' && dir !== '') {
    const candidate = join(dir, 'node_modules', '@phosphor-icons', 'core')
    if (existsSync(candidate)) {
      phosphorRoot = candidate
      return phosphorRoot
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  phosphorRoot = null
  return phosphorRoot
}

let iconResolverInstalled = false
const ensureIconResolver = (): void => {
  if (iconResolverInstalled) return
  iconResolverInstalled = true
  setIconResolver((name, weight) => {
    const root = findPhosphorRoot()
    if (!root) return null
    // Phosphor names regular weight as `<name>.svg` and every other weight
    // as `<name>-<weight>.svg`.
    const fname = weight === 'regular' ? `${name}.svg` : `${name}-${weight}.svg`
    try {
      return readFileSync(join(root, 'assets', weight, fname), 'utf-8')
    } catch {
      return null
    }
  })
}

export interface PageSize {
  width: number
  height: number
}

const SIZE_PRESETS: Record<string, PageSize> = {
  '16:9': { width: 1920, height: 1080 },
  '4:3': { width: 1440, height: 1080 },
  letter: { width: 1632, height: 1056 },
  a4: { width: 1684, height: 1191 },
}

export interface BuildPdfOptions {
  projectRoot: string
  pathId?: string
  outDir?: string
  size?: keyof typeof SIZE_PRESETS | PageSize
}

/**
 * Per-slide overflow report emitted by every build target. `scrollHeight` is
 * the natural content height puppeteer measured; `overshoot` is the number of
 * pixels past the configured page height. Slides at or below the page height
 * are not included in the array. Optional on the result types so existing
 * callers don't need to change.
 */
export interface SlideOverflow {
  pathId: string
  slideId: string
  scrollHeight: number
  overshoot: number
}

export interface BuildPdfResult {
  files: Array<{ pathId: string; file: string; bytes: number; slides: number }>
  overflows?: SlideOverflow[]
}

const readJson = <T = unknown>(path: string): T => JSON.parse(readFileSync(path, 'utf-8')) as T

const collectJsonDir = (dir: string): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return out
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue
    out[file.replace(/\.json$/, '')] = readJson(join(dir, file))
  }
  return out
}

const loadProject = async (projectRoot: string) => {
  // Install the Phosphor sync resolver before any renderDeck call. Idempotent.
  ensureIconResolver()

  const root = resolve(projectRoot)
  const manifestPath = join(root, 'deck.json')
  if (!existsSync(manifestPath)) {
    throw new Error(`deck.json not found at ${manifestPath}`)
  }
  const manifest = Manifest.parse(readJson(manifestPath))

  const slidesRaw = collectJsonDir(join(root, 'slides'))
  const slides = new Map<string, Slide>()
  for (const [id, raw] of Object.entries(slidesRaw)) {
    let parsed: Slide
    try {
      parsed = Slide.parse(raw)
    } catch (err) {
      // Re-raise with the slide filename so the user knows which file to fix.
      throw new Error(`Could not load slide "${id}.json": ${(err as Error).message}`)
    }
    slides.set(parsed.id, parsed)
    if (parsed.id !== id) {
      console.warn(`Slide file id "${parsed.id}" does not match filename "${id}".`)
    }
  }

  const projectThemes = Object.values(collectJsonDir(join(root, 'themes'))).map((t) =>
    Theme.parse(t),
  )

  let userConfig: VersoConfig = {}
  for (const ext of ['ts', 'mts', 'js', 'mjs']) {
    const p = join(root, `verso.config.${ext}`)
    if (existsSync(p)) {
      const mod = (await import(pathToFileURL(p).href)) as { default?: VersoConfig }
      userConfig = mod.default ?? {}
      break
    }
  }

  const registry = buildRegistry({
    builtIn: {
      themes: builtInThemes,
      layouts: builtInLayouts,
      components: builtInComponents,
    },
    user: {
      ...userConfig,
      themes: [...(userConfig.themes ?? []), ...projectThemes],
    },
  })

  const blocking = validateDeck({ manifest, slides, registry }).filter(isBlockingIssue)
  if (blocking.length > 0) throw new Error(`Could not build the deck.\n${formatIssues(blocking)}`)

  return { root, manifest, slides, registry }
}

const findPackageDir = (pkgName: string): string | undefined => {
  // Walk up from this file to find node_modules with the package.
  let dir = here
  while (dir !== '/' && dir !== '') {
    const candidate = join(dir, 'node_modules', pkgName)
    if (existsSync(candidate)) return candidate
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return undefined
}

const loadLayoutsCss = (): string => {
  const layoutsPkg = findPackageDir('@starside-io/verso-layouts')
  if (!layoutsPkg) return ''
  const cssPath = join(layoutsPkg, 'src/styles.css')
  return existsSync(cssPath) ? readFileSync(cssPath, 'utf-8') : ''
}

const loadProjectCss = (root: string): string => {
  for (const name of ['styles.css', 'verso.css']) {
    const p = join(root, name)
    if (existsSync(p)) return readFileSync(p, 'utf-8')
  }
  return ''
}

const printCss = (size: PageSize): string => `
@page { size: ${size.width}px ${size.height}px; margin: 0; }
html, body {
  margin: 0;
  padding: 0;
  background: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.verso-slide {
  width: ${size.width}px !important;
  height: ${size.height}px !important;
  min-height: ${size.height}px !important;
  max-height: ${size.height}px !important;
  padding: 2.5rem 3rem !important;
  box-sizing: border-box !important;
  background: var(--color-background, var(--color-classic, #fff)) !important;
  color: var(--color-foreground, #1c1c1c) !important;
  display: flex !important;
  flex-direction: column !important;
  break-after: page !important;
  page-break-after: always !important;
  overflow: hidden !important;
  position: relative !important;
}
.verso-slide:last-child {
  break-after: auto !important;
  page-break-after: auto !important;
}
`

/**
 * After puppeteer paints a page that contains one or more rendered slides,
 * measure each `.verso-slide`'s natural `scrollHeight`. The build pipeline
 * forces `max-height` on the slide (so the PDF/HTML/PNG render at a fixed
 * size), which means content past the bound is silently clipped. The
 * measurement here is purely diagnostic; we don't fail the build, we just
 * collect the data so callers can warn the author.
 *
 * Returns one entry per overflowing slide. Slides at or below the page height
 * are not included.
 */
const measureOverflows = async (
  page: import('puppeteer').Page,
  pathId: string,
  pageHeight: number,
): Promise<SlideOverflow[]> => {
  const measurements = await page.evaluate(() => {
    const slides = Array.from(document.querySelectorAll<HTMLElement>('.verso-slide'))
    return slides.map((el) => ({
      slideId: el.getAttribute('data-slide-id') ?? '',
      scrollHeight: el.scrollHeight,
    }))
  })
  const out: SlideOverflow[] = []
  for (const m of measurements) {
    if (m.scrollHeight > pageHeight) {
      out.push({
        pathId,
        slideId: m.slideId,
        scrollHeight: m.scrollHeight,
        overshoot: m.scrollHeight - pageHeight,
      })
    }
  }
  return out
}

/**
 * Print one yellow warning line per overflowing slide to stdout. Stdout (not
 * stderr) so CI pipes don't pollute. ANSI yellow is hand-rolled to avoid a
 * dependency on chalk / picocolors in this package.
 */
const printOverflowWarnings = (overflows: SlideOverflow[], pageHeight: number): void => {
  if (overflows.length === 0) return
  const tty = !!process.stdout.isTTY
  const ESC = String.fromCharCode(27)
  const yellow = (s: string): string => (tty ? `${ESC}[33m${s}${ESC}[0m` : s)
  for (const o of overflows) {
    process.stdout.write(
      yellow(
        `\u26a0 Slide "${o.slideId}" overflows by ${o.overshoot}px (${o.scrollHeight} of ${pageHeight}).\n`,
      ),
    )
  }
}

const buildHtmlForPath = (
  manifest: Manifest,
  slides: Map<string, Slide>,
  registry: ReturnType<typeof buildRegistry>,
  pathId: string,
  size: PageSize,
  layoutsCss: string,
  projectCss: string,
): { html: string; slideCount: number } => {
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const slidesHtml = deck.slides.map((s) => s.html).join('\n')

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${manifest.title} - ${pathId}</title>
<style>${layoutsCss}</style>
<style>${projectCss}</style>
<style>${printCss(size)}</style>
</head>
<body>
${slidesHtml}
</body>
</html>`

  return { html, slideCount: deck.slides.length }
}

const startStaticServer = async (
  root: string,
  htmlByPath: Map<string, string>,
): Promise<{ url: string; close: () => void }> => {
  const mimeMap: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
  }

  const server = createHttpServer((req, res) => {
    const url = req.url ?? '/'
    const pathOnly = url.split('?')[0]!
    if (pathOnly.startsWith('/__verso/page/')) {
      const id = decodeURIComponent(pathOnly.replace('/__verso/page/', ''))
      const html = htmlByPath.get(id)
      if (!html) {
        res.statusCode = 404
        res.end(`No path "${id}"`)
        return
      }
      res.setHeader('Content-Type', mimeMap['.html']!)
      res.end(html)
      return
    }

    // Serve project files (images, fonts, etc.) relative to project root.
    const safe = pathOnly.replace(/^\/+/, '')
    const filePath = resolve(root, safe)
    if (!filePath.startsWith(root)) {
      res.statusCode = 403
      res.end('Forbidden')
      return
    }
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.statusCode = 404
      res.end('Not found')
      return
    }
    const mime = mimeMap[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
    res.setHeader('Content-Type', mime)
    res.end(readFileSync(filePath))
  })

  await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()))
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw new Error('Failed to start static server')
  return {
    url: `http://127.0.0.1:${addr.port}`,
    close: () => server.close(),
  }
}

export interface BuildPngOptions {
  projectRoot: string
  pathId?: string
  slideId: string
  outDir?: string
  size?: keyof typeof SIZE_PRESETS | PageSize
}

export interface BuildPngResult {
  pathId: string
  slideId: string
  file: string
  bytes: number
  overflows?: SlideOverflow[]
}

const buildSlideHtmlForPng = (
  manifest: Manifest,
  slides: Map<string, Slide>,
  registry: ReturnType<typeof buildRegistry>,
  pathId: string,
  slideId: string,
  size: PageSize,
  layoutsCss: string,
  projectCss: string,
): string | null => {
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const found = deck.slides.find((s) => s.slide.id === slideId)
  if (!found) return null
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${manifest.title} - ${slideId}</title>
<style>${layoutsCss}</style>
<style>${projectCss}</style>
<style>${printCss(size)}</style>
</head>
<body>
${found.html}
</body>
</html>`
}

export const buildPng = async (options: BuildPngOptions): Promise<BuildPngResult> => {
  const { root, manifest, slides, registry } = await loadProject(options.projectRoot)
  const outDir = resolve(options.outDir ? options.outDir : join(root, 'dist'))
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })

  const sizeInput = options.size ?? '16:9'
  const size: PageSize =
    typeof sizeInput === 'string'
      ? (SIZE_PRESETS[sizeInput] ??
        (() => {
          throw new Error(`Unknown size preset "${sizeInput}". Try one of: ${Object.keys(SIZE_PRESETS).join(', ')}`)
        })())
      : sizeInput

  const allPathIds = Object.keys(manifest.paths)
  const pathId = options.pathId ?? allPathIds[0] ?? 'full'

  const layoutsCss = loadLayoutsCss()
  const projectCss = loadProjectCss(root)
  const html = buildSlideHtmlForPng(
    manifest,
    slides,
    registry,
    pathId,
    options.slideId,
    size,
    layoutsCss,
    projectCss,
  )
  if (!html) {
    throw new Error(`Slide "${options.slideId}" not found in path "${pathId}".`)
  }

  const htmlByPath = new Map<string, string>([[`${pathId}/${options.slideId}`, html]])
  const server = await startStaticServer(root, htmlByPath)
  const browser = await puppeteer.launch({ headless: true })
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: size.width, height: size.height, deviceScaleFactor: 1 })
    await page.goto(
      `${server.url}/__verso/page/${encodeURIComponent(`${pathId}/${options.slideId}`)}`,
      { waitUntil: 'networkidle0' },
    )
    // Single-slide overflow check before rasterizing.
    const overflows = await measureOverflows(page, pathId, size.height)
    const buf = await page.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width: size.width, height: size.height },
      omitBackground: false,
    })
    const safe = options.slideId.replace(/[^a-zA-Z0-9._-]/g, '_')
    const file = join(outDir, `${pathId}-${safe}.png`)
    writeFileSync(file, buf)
    await page.close()
    printOverflowWarnings(overflows, size.height)
    return {
      pathId,
      slideId: options.slideId,
      file,
      bytes: buf.byteLength,
      ...(overflows.length ? { overflows } : {}),
    }
  } finally {
    await browser.close()
    server.close()
  }
}

export interface BuildHtmlOptions {
  projectRoot: string
  pathId?: string
  outDir?: string
  size?: keyof typeof SIZE_PRESETS | PageSize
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
  registry: ReturnType<typeof buildRegistry>,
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
  const { root, manifest, slides, registry } = await loadProject(options.projectRoot)
  const outDir = resolve(options.outDir ? options.outDir : join(root, 'dist'))
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })

  const sizeInput = options.size ?? '16:9'
  const size: PageSize =
    typeof sizeInput === 'string'
      ? (SIZE_PRESETS[sizeInput] ??
        (() => {
          throw new Error(`Unknown size preset "${sizeInput}". Try one of: ${Object.keys(SIZE_PRESETS).join(', ')}`)
        })())
      : sizeInput

  const allPathIds = Object.keys(manifest.paths)
  const pathIds = options.pathId ? [options.pathId] : allPathIds.length ? allPathIds : ['full']
  if (options.pathId && !allPathIds.includes(options.pathId) && options.pathId !== 'full') {
    throw new Error(`Path "${options.pathId}" not found in manifest. Available: ${allPathIds.join(', ')}`)
  }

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

  const overflows = await measureOverflowsForPaths(
    root,
    measureHtmlByPath,
    pathIds,
    size,
  )
  printOverflowWarnings(overflows, size.height)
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
  const { root, manifest, slides, registry } = await loadProject(options.projectRoot)
  const outDir = resolve(options.outDir ? options.outDir : join(root, 'dist'))
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })

  const sizeInput = options.size ?? '16:9'
  const size: PageSize =
    typeof sizeInput === 'string'
      ? (SIZE_PRESETS[sizeInput] ??
        (() => {
          throw new Error(`Unknown size preset "${sizeInput}". Try one of: ${Object.keys(SIZE_PRESETS).join(', ')}`)
        })())
      : sizeInput

  const allPathIds = Object.keys(manifest.paths)
  const pathIds = options.pathId ? [options.pathId] : allPathIds.length ? allPathIds : ['full']
  if (options.pathId && !allPathIds.includes(options.pathId) && options.pathId !== 'full') {
    throw new Error(`Path "${options.pathId}" not found in manifest. Available: ${allPathIds.join(', ')}`)
  }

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

  printOverflowWarnings(overflows, size.height)
  return { files: results, overflows: overflows.length ? overflows : undefined }
}
