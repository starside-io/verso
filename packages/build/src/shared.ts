// Pieces every export target needs: project loading, CSS assembly, page HTML,
// the local static server, and overflow measurement.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFaceCss, resolveThemeRef } from '@starside-io/verso-core'
import { builtInLayouts } from '@starside-io/verso-layouts'
import {
  type FitResult,
  type ResolvedRegistry,
  type VersoConfig,
  buildRegistry,
  canvasVars,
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

/** Every icon name that exports can draw. Undefined when the icon package is missing. */
export const knownIconNames = (): Set<string> | undefined => {
  const root = findPhosphorRoot()
  const dir = root && join(root, 'assets', 'regular')
  if (!dir || !existsSync(dir)) return undefined
  return new Set(readdirSync(dir).map((f) => f.replace(/\.svg$/, '')))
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
  const dist = join(layoutsPkg, 'dist')
  const cssPath = join(dist, 'styles.css')
  if (!existsSync(cssPath)) {
    throw new Error(`Layout styles not found at ${cssPath}. Build @starside-io/verso-layouts first.`)
  }
  const css = readFileSync(cssPath, 'utf-8')
  // Embed the bundled fonts: exported pages must not depend on this package.
  return css.replace(/url\("\.\/(fonts\/[^"]+)"\)/g, (_, file) => `url("${dataUrl(join(dist, file))}")`)
}

/** The script that scales, fits and drives slides on a standalone page. */
export const loadPlayerJs = (): string => {
  const runtimePkg = findPackageDir('@starside-io/verso-runtime')
  const file = runtimePkg && join(runtimePkg, 'dist/player.global.js')
  if (!file || !existsSync(file)) {
    throw new Error('Player script not found. Build @starside-io/verso-runtime first.')
  }
  return readFileSync(file, 'utf-8')
}

export const MIME_BY_EXT: Record<string, string> = {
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

const mimeOf = (file: string): string =>
  MIME_BY_EXT[extname(file).toLowerCase()] ?? 'application/octet-stream'

const dataUrl = (file: string): string =>
  `data:${mimeOf(file)};base64,${readFileSync(file).toString('base64')}`

/** Absolute path of a project-relative reference, or null when it leaves the project. */
const resolveInProject = (root: string, ref: string): string | null => {
  const file = resolve(root, ref.replace(/^\/+/, ''))
  return file === root || file.startsWith(root + sep) ? file : null
}

/**
 * A project image or font as a data URL, or null when it is missing. Any other
 * kind of file is refused: a deck that names ".env" as a picture must not get it
 * embedded in an export that people pass on.
 */
export const fileToDataUrl = (root: string, ref: string): string | null => {
  const file = resolveInProject(root, ref)
  if (file && !/^(?:image|font)\//.test(mimeOf(file))) return null
  return file && existsSync(file) && statSync(file).isFile() ? dataUrl(file) : null
}

/**
 * `@font-face` rules for the fonts the deck's theme ships. Project files are
 * embedded; remote URLs are left as they are.
 */
export const loadThemeFontCss = (
  root: string,
  manifest: Manifest,
  registry: ResolvedRegistry,
): string =>
  fontFaceCss(resolveThemeRef({ manifest, registry: registry.themes }).fonts, (src) => {
    if (/^(https?:|data:)/i.test(src)) return src
    const url = fileToDataUrl(root, src)
    if (!url) console.warn(`Theme font "${src}" not found in the project.`)
    return url ?? src
  })

export interface DeckStyles {
  layoutsCss: string
  fontCss: string
  projectCss: string
}

export const loadDeckStyles = (
  root: string,
  manifest: Manifest,
  registry: ResolvedRegistry,
): DeckStyles => ({
  layoutsCss: loadLayoutsCss(),
  fontCss: loadThemeFontCss(root, manifest, registry),
  projectCss: loadProjectCss(root),
})

export const loadProjectCss = (root: string): string => {
  for (const name of ['styles.css', 'verso.css']) {
    const p = join(root, name)
    if (existsSync(p)) return readFileSync(p, 'utf-8')
  }
  return ''
}

export const printCss = (size: PageSize): string => `
@page { size: ${size.width}px ${size.height}px; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
`

/**
 * Shrink slides that do not fit and report the ones that still overflow at the
 * smallest scale. Must run before a page is captured. Purely diagnostic beyond
 * that: the build does not fail, callers warn the author.
 */
export const fitAndMeasure = async (
  page: import('puppeteer').Page,
  pathId: string,
  pageHeight: number,
): Promise<SlideOverflow[]> => {
  const results = await page.evaluate(() =>
    (globalThis as unknown as { VersoPlayer: { fitAll: () => Promise<FitResult[]> } }).VersoPlayer.fitAll(),
  )
  return results
    .filter((r) => r.overflow > 0)
    .map((r) => ({
      pathId,
      slideId: r.slideId,
      scrollHeight: pageHeight + r.overflow,
      overshoot: r.overflow,
    }))
}

/** The drawing each chart on a fitted page shows, in document order. */
export const shownDrawings = (page: import('puppeteer').Page): Promise<(string | null)[]> =>
  page.evaluate(() =>
    (
      globalThis as unknown as { VersoPlayer: { shownDrawings: () => (string | null)[] } }
    ).VersoPlayer.shownDrawings(),
  )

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

export const escapeText = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** A path id as part of a file name. It comes from the deck, so no separators. */
export const pathFileName = (pathId: string): string =>
  // biome-ignore lint/suspicious/noControlCharactersInRegex: not valid in file names
  pathId.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_')

/**
 * Content Security Policy for a standalone page, as a <meta> element. The one
 * script allowed is `script`, by hash, so markup that slipped past the sanitizer
 * still could not run anything. Styles stay inline, because every slide sets its
 * colors in a style attribute. Pictures, fonts and embeds may be remote: decks
 * use them. See docs/security.md.
 */
export const cspMeta = (script: string, projectCss: string): string => {
  const hash = createHash('sha256').update(script).digest('base64')
  // A project stylesheet may import a font service.
  const imports = [...projectCss.matchAll(/@import\s+(?:url\(\s*)?["']?(https:\/\/[\w.-]+(?::\d+)?)/gi)]
  const remote = "'self' data: https: http:"
  const policy = [
    "default-src 'none'",
    `script-src 'sha256-${hash}'`,
    ["style-src 'unsafe-inline'", ...new Set(imports.map((m) => m[1]))].join(' '),
    `img-src ${remote}`,
    `font-src ${remote}`,
    `media-src ${remote}`,
    "frame-src 'self' https: http:",
    "base-uri 'none'",
    "form-action 'none'",
  ]
  return `<meta http-equiv="Content-Security-Policy" content="${policy.join('; ')}" />`
}

/** Wrap rendered slides in the page used for PDF, PNG and measuring. */
// The slides stand in one tall page. Without a scrollbar: when one appears while
// a page of charts is laid out, Chrome 147 crashes on its container queries.
const SCREEN_CSS = '@media screen { html { overflow: hidden; } }'

export const pageHtml = (options: {
  title: string
  slidesHtml: string
  size: PageSize
  styles: DeckStyles
}): string => {
  const script = loadPlayerJs()
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
${cspMeta(script, options.styles.projectCss)}
<title>${escapeText(options.title)}</title>
<style>${options.styles.layoutsCss}</style>
<style>${options.styles.fontCss}</style>
<style>${printCss(options.size)}</style>
<style>${SCREEN_CSS}</style>
<style>${options.styles.projectCss}</style>
</head>
<body style="${canvasVars(options.size)}">
${options.slidesHtml}
<script>${script}</script>
</body>
</html>`
}

export const buildHtmlForPath = (
  manifest: Manifest,
  slides: Map<string, Slide>,
  registry: ResolvedRegistry,
  pathId: string,
  size: PageSize,
  styles: DeckStyles,
): { html: string; slideCount: number } => {
  const deck = renderDeck({ manifest, slides, registry, pathId })
  const html = pageHtml({
    title: `${manifest.title} - ${pathId}`,
    slidesHtml: deck.slides.map((s) => s.html).join('\n'),
    size,
    styles,
  })
  return { html, slideCount: deck.slides.length }
}

const PAGE_PARAM = 'verso-page'

/**
 * Address of a page on the static server. It sits at the server root so that
 * relative references ("assets/logo.png") resolve against the project.
 */
export const pageUrl = (server: { url: string }, pathId: string): string =>
  `${server.url}/?${PAGE_PARAM}=${encodeURIComponent(pathId)}`

export const startStaticServer = async (
  root: string,
  htmlByPath: Map<string, string>,
): Promise<{ url: string; close: () => void }> => {
  const server = createHttpServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const pathOnly = url.pathname
    const id = url.searchParams.get(PAGE_PARAM)
    if (pathOnly === '/' && id !== null) {
      const html = htmlByPath.get(id)
      if (!html) {
        res.statusCode = 404
        res.end(`No path "${id}"`)
        return
      }
      res.setHeader('Content-Type', MIME_BY_EXT['.html']!)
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
    const filePath = resolveInProject(root, safe)
    if (!filePath) {
      res.statusCode = 403
      res.end('Forbidden')
      return
    }
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.statusCode = 404
      res.end('Not found')
      return
    }
    res.setHeader('Content-Type', mimeOf(filePath))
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
