// Dumps `renderDeck` HTML for example decks plus the synthetic layout matrix,
// one file per slide and path. Run it before and after a renderer change and
// `diff -r` the two directories to prove that existing decks are untouched.
//
//   pnpm --filter @starside-io/verso-layouts snapshot <outDir> <deckDir...>
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { type VersoConfig, buildRegistry, renderDeck } from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import { Manifest, Slide, Theme } from '@starside-io/verso-schema'
import { builtInThemes } from '@starside-io/verso-themes'
import { builtInLayouts } from '../src/index.js'
import { MATRIX_CONTENT, MATRIX_PATH_GATED, buildMatrixDeck } from './matrix.js'

const readJsonDir = (dir: string): unknown[] =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf-8')))
    : []

interface Deck {
  manifest: Manifest
  slides: Map<string, Slide>
  user?: VersoConfig
}

const loadDeck = async (dir: string): Promise<Deck> => {
  const manifest = Manifest.parse(JSON.parse(readFileSync(join(dir, 'deck.json'), 'utf-8')))
  const parsed = readJsonDir(join(dir, 'slides')).map((raw) => Slide.parse(raw))
  const configPath = join(dir, 'verso.config.ts')
  const config: VersoConfig = existsSync(configPath)
    ? ((await import(pathToFileURL(configPath).href)) as { default: VersoConfig }).default
    : {}
  const themes = readJsonDir(join(dir, 'themes')).map((raw) => Theme.parse(raw))
  return {
    manifest,
    slides: new Map(parsed.map((s) => [s.id, s])),
    user: { ...config, themes: [...(config.themes ?? []), ...themes] },
  }
}

const dump = (outDir: string, name: string, { manifest, slides, user }: Deck): number => {
  const registry = buildRegistry({
    builtIn: { themes: builtInThemes, layouts: builtInLayouts, components: builtInComponents },
    user,
  })
  const pathIds = Object.keys(manifest.paths)
  let count = 0
  for (const pathId of pathIds.length > 0 ? pathIds : ['full']) {
    const dir = join(outDir, name, pathId)
    mkdirSync(dir, { recursive: true })
    const deck = renderDeck({
      // Pin the clock-driven variables so two runs are comparable.
      manifest: {
        ...manifest,
        variables: { date: '2000-01-01', time: '00:00', ...manifest.variables },
      },
      slides,
      registry,
      pathId,
    })
    for (const { slide, html } of deck.slides) {
      writeFileSync(join(dir, `${slide.id}.html`), html)
      count++
    }
  }
  return count
}

const [outArg, ...deckArgs] = process.argv.slice(2)
if (!outArg) {
  console.error('Usage: render-snapshot.ts <outDir> <deckDir...>')
  process.exit(1)
}
// pnpm runs scripts from the package directory; resolve against the caller's.
const cwd = process.env.INIT_CWD ?? process.cwd()
const outDir = resolve(cwd, outArg)

for (const arg of deckArgs) {
  const dir = resolve(cwd, arg)
  console.log(`${basename(dir)}: ${dump(outDir, basename(dir), await loadDeck(dir))} slides`)
}
const names = builtInLayouts.map((l) => l.name).sort()
const matrix = buildMatrixDeck(names, { ...MATRIX_CONTENT, ...MATRIX_PATH_GATED })
console.log(`matrix: ${dump(outDir, 'matrix', matrix)} slides`)
