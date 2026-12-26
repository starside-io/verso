// Pieces every export target needs: project loading, CSS assembly, page HTML,
// the local static server, and overflow measurement.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { builtInLayouts } from '@starside-io/verso-layouts'
import {
  type ResolvedRegistry,
  type VersoConfig,
  buildRegistry,
  formatIssues,
  isBlockingIssue,
  renderDeck,
  setIconResolver,
  validateDeck,
} from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import { Manifest, Slide, Theme } from '@starside-io/verso-schema'
import { builtInThemes } from '@starside-io/verso-themes'
import { loadUserConfig } from './config.js'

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

export const SIZE_PRESETS: Record<string, PageSize> = {
  '16:9': { width: 1920, height: 1080 },
  '4:3': { width: 1440, height: 1080 },
  letter: { width: 1632, height: 1056 },
  a4: { width: 1684, height: 1191 },
}

/** Resolve a `--size` preset name or an explicit size to pixels. */
export const resolveSize = (input: string | PageSize = '16:9'): PageSize => {
  if (typeof input !== 'string') return input
  const preset = SIZE_PRESETS[input]
  if (!preset) {
    throw new Error(
      `Unknown size preset "${input}". Try one of: ${Object.keys(SIZE_PRESETS).join(', ')}`,
    )
  }
  return preset
}

/**
 * Throw when a requested path is neither declared in the manifest nor the
 * implicit "full" path.
 */
export const assertPathExists = (manifest: Manifest, pathId: string): void => {
  const ids = Object.keys(manifest.paths)
  if (pathId === 'full' || ids.includes(pathId)) return
  throw new Error(
    `Path "${pathId}" not found in manifest. Available: ${ids.length ? ids.join(', ') : 'full'}`,
  )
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

/** Built-ins plus the project's own config and themes, with the project winning. */
export const createProjectRegistry = (
  userConfig: VersoConfig,
  projectThemes: Theme[],
): ResolvedRegistry =>
  buildRegistry({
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

export interface LoadProjectOptions {
  /**
   * Set to false to load a deck whose slides do not fit their layouts. They
   * render as well as they can instead of stopping the export.
   */
  validate?: boolean
}

export const loadProject = async (projectRoot: string, options: LoadProjectOptions = {}) => {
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

  const { config: userConfig } = await loadUserConfig(root)

  const registry = createProjectRegistry(userConfig, projectThemes)

  if (options.validate !== false) {
    const blocking = validateDeck({ manifest, slides, registry }).filter(isBlockingIssue)
    if (blocking.length > 0) throw new Error(`Could not build the deck.\n${formatIssues(blocking)}`)
  }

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

export const loadLayoutsCss = (): string => {
  const layoutsPkg = findPackageDir('@starside-io/verso-layouts')
  if (!layoutsPkg) return ''
  const cssPath = join(layoutsPkg, 'src/styles.css')
  return existsSync(cssPath) ? readFileSync(cssPath, 'utf-8') : ''
}

export const loadProjectCss = (root: string): string => {
  for (const name of ['styles.css', 'verso.css']) {
    const p = join(root, name)
    if (existsSync(p)) return readFileSync(p, 'utf-8')
  }
  return ''
}

export const printCss = (size: PageSize): string => `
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
export const measureOverflows = async (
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
export const printOverflowWarnings = (overflows: SlideOverflow[], pageHeight: number): void => {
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

/** Wrap rendered slides in the fixed-size page used for PDF, PNG and measuring. */
export const pageHtml = (options: {
  title: string
  slidesHtml: string
  size: PageSize
  layoutsCss: string
  projectCss: string
}): string => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${options.title}</title>
<style>${options.layoutsCss}</style>
<style>${options.projectCss}</style>
<style>${printCss(options.size)}</style>
</head>
<body>
${options.slidesHtml}
</body>
</html>`

export const buildHtmlForPath = (
  manifest: Manifest,
  slides: Map<string, Slide>,
  registry: ResolvedRegistry,
  pathId: string,
  size: PageSize,
  layoutsCss: string,
  projectCss: string,
): { html: string; slideCount: number } => {
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const html = pageHtml({
    title: `${manifest.title} - ${pathId}`,
    slidesHtml: deck.slides.map((s) => s.html).join('\n'),
    size,
    layoutsCss,
    projectCss,
  })
  return { html, slideCount: deck.slides.length }
}

export const startStaticServer = async (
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
    let safe = pathOnly.replace(/^\/+/, '')
    try {
      safe = decodeURIComponent(safe)
    } catch {
      // Not valid percent-encoding: look the name up as written.
    }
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
