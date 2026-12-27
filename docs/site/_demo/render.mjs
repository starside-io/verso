import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
/**
 * Generate every slide image of the marketing site.
 *
 * Pass 1: the demo slides of this folder on the default theme.
 * Pass 2: one demo slide on every built-in theme, for the themes showcase.
 * Pass 3: one path-aware demo slide, cut for three audiences.
 * Pass 4: a few slides of `examples/layouts-gallery`.
 *
 * Outputs land in `docs/site/images/` as 1920x1080 PNG.
 *
 * Run it with `node docs/site/_demo/render.mjs`. The workspace has to be built
 * first (`pnpm build`).
 */
// Relative path, so this script can run without being part of the pnpm
// workspace.
import { buildPng } from '../../../packages/build/dist/index.js'

const here = dirname(fileURLToPath(import.meta.url))
const gallery = resolve(here, '../../../examples/layouts-gallery')
const outDir = resolve(here, '../images')
const deckPath = join(here, 'deck.json')
mkdirSync(outDir, { recursive: true })

const DEFAULT_THEME = 'verso-neon'
const THEMES = [
  'verso-slate',
  'verso-executive',
  'verso-warm',
  'verso-mono',
  'verso-forest',
  'verso-neon',
  'verso-mars',
]
const DEMO_SLIDES = ['01-two-col', '02-stats', '03-quote', '04-cover']
const AUDIENCE_PATHS = ['sales', 'engineering', 'exec']
// Gallery slide id -> image name.
const GALLERY_SLIDES = {
  'image-left': 'full-02-image-left',
  'executive-summary': 'full-executive-summary',
  'feature-chart-trend': 'full-chart',
  'feature-harvey-balls': 'full-harvey-balls',
  'feature-matrix': 'full-matrix',
  'feature-gantt': 'full-gantt',
  'feature-driver-tree': 'full-driver-tree',
}

const render = async (projectRoot, pathId, slideId, name) => {
  const result = await buildPng({ projectRoot, pathId, slideId, outDir })
  renameSync(result.file, join(outDir, `${name}.png`))
  console.log(`  ${name}.png (${Math.round(result.bytes / 1024)} KB)`)
}

const originalDeck = readFileSync(deckPath, 'utf-8')
const setTheme = (theme) => {
  const manifest = { ...JSON.parse(originalDeck), theme }
  writeFileSync(deckPath, `${JSON.stringify(manifest, null, 2)}\n`)
}

try {
  setTheme(DEFAULT_THEME)
  for (const id of DEMO_SLIDES) await render(here, 'full', id, `default-${id}`)
  for (const pathId of AUDIENCE_PATHS) await render(here, pathId, '05-paths', `path-${pathId}`)

  for (const theme of THEMES) {
    setTheme(theme)
    await render(here, 'full', '06-theme', `theme-${theme}`)
  }
} finally {
  writeFileSync(deckPath, originalDeck)
}

for (const [id, name] of Object.entries(GALLERY_SLIDES)) await render(gallery, 'full', id, name)
