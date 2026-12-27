// Writes everything derived from the layout catalog:
//
//   packages/layouts/catalog.json   machine-readable catalog
//   docs/layouts.md                 the tables between the generated markers
//   examples/layouts-gallery        one slide per layout, and slide_order
//
//   pnpm --filter @starside-io/verso-layouts generate [--check]
//
// --check writes nothing and exits non-zero when any output is stale.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { LayoutSlotDef } from '@starside-io/verso-runtime'
import { type LayoutCatalogEntry, layoutCatalog } from '../src/index.js'

const repoRoot = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
const galleryDir = join(repoRoot, 'examples/layouts-gallery')
const slidesDir = join(galleryDir, 'slides')

const MARKER_START = '<!-- generated:layouts:start -->'
const MARKER_END = '<!-- generated:layouts:end -->'

// Hand-written gallery slides. They show features rather than layouts and are
// never touched here; every other slide file is generated.
const FEATURE_SLIDES = [
  'feature-chart-forecast',
  'feature-chart-pair-comparison',
  'feature-chart-trend',
  'feature-chart-bridge',
  'feature-table',
  'feature-chart-pair-mix',
  'feature-harvey-balls',
  'feature-gantt',
  'feature-matrix',
  'feature-driver-tree',
  'feature-svg-diagram',
  'feature-compare-figures',
  'feature-side-figure',
  'feature-inline-formatting',
  'feature-primitives',
  'feature-bullet-icons',
  'feature-aligned-content',
  'feature-image-alignment',
  'feature-footer-source',
  'feature-agenda-auto',
  'feature-agenda-current',
]

const aliases = layoutCatalog.filter((l) => l.aliasOf)

const toJson = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`
const slugify = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const byCategory = (): Map<string, LayoutCatalogEntry[]> => {
  const groups = new Map<string, LayoutCatalogEntry[]>()
  // Other names for a layout come last and on their own: they are not designs.
  for (const entry of layoutCatalog.filter((l) => !l.aliasOf)) {
    groups.set(entry.category, [...(groups.get(entry.category) ?? []), entry])
  }
  return groups
}

const slotCount = ({ min = 0, max }: LayoutSlotDef): string => {
  if (max === undefined) return min === 0 ? 'optional' : `${min} or more`
  if (min === max) return `exactly ${min}`
  return min === 0 ? `up to ${max}, optional` : `${min} to ${max}`
}

const slotLine = (slot: LayoutSlotDef): string => {
  const types = slot.accepts ? `, ${slot.accepts.map((t) => `\`${t}\``).join(' or ')} only` : ''
  return `\`${slot.name}\` (${slotCount(slot)}${types}): ${slot.description}`
}

const layoutTables = (): string => {
  const sections = [...byCategory()].map(([category, entries]) => {
    const rows = entries.map((l) => {
      const slots = l.slots.length > 0 ? l.slots.map(slotLine).join('<br>') : 'None.'
      const avoid = l.avoidWhen ? `<br>Avoid when: ${l.avoidWhen}` : ''
      return `| \`${l.name}\` | ${l.description} | ${l.whenToUse}${avoid} | ${slots} |`
    })
    return [
      `### ${category}`,
      '',
      '| Layout | Looks like | Use it for | Slots |',
      '|--------|------------|------------|-------|',
      ...rows,
    ].join('\n')
  })
  const names = aliases.map((l) => `| \`${l.name}\` | \`${l.aliasOf}\` |`)
  sections.push(
    [
      '### Aliases',
      '',
      'Second names that older decks use. They look the same as the layout next to them. Do not use them in new slides.',
      '',
      '| Alias | Use instead |',
      '|-------|-------------|',
      ...names,
    ].join('\n'),
  )
  return sections.join('\n\n')
}

const layoutsDoc = (current: string): string => {
  const start = current.indexOf(MARKER_START)
  const end = current.indexOf(MARKER_END)
  if (start < 0 || end < start) throw new Error('docs/layouts.md is missing the generated markers.')
  return `${current.slice(0, start)}${MARKER_START}\n\n${layoutTables()}\n\n${current.slice(end)}`
}

const galleryDeck = (current: string): string => {
  const section = (title: string) => ({ type: 'section', id: slugify(title), title })
  const order = [...byCategory()].flatMap(([category, entries]) => [
    section(category),
    ...entries.map((l) => l.name),
  ])
  return toJson({
    ...JSON.parse(current),
    slide_order: [
      ...order,
      section('Features'),
      ...FEATURE_SLIDES,
      section('Aliases'),
      ...aliases.map((l) => l.name),
    ],
  })
}

/** Absolute path to expected content, for every generated file. */
export const generateOutputs = (): Map<string, string> => {
  const outputs = new Map<string, string>()
  outputs.set(join(repoRoot, 'packages/layouts/catalog.json'), toJson(layoutCatalog))
  const docPath = join(repoRoot, 'docs/layouts.md')
  outputs.set(docPath, layoutsDoc(readFileSync(docPath, 'utf-8')))
  const deckPath = join(galleryDir, 'deck.json')
  outputs.set(deckPath, galleryDeck(readFileSync(deckPath, 'utf-8')))
  for (const layout of layoutCatalog) {
    outputs.set(join(slidesDir, `${layout.name}.json`), toJson(layout.example))
  }
  return outputs
}

/** Problems that make the outputs stale, as printable lines. Empty when fresh. */
export const findStaleOutputs = (): string[] => {
  const outputs = generateOutputs()
  const stale = [...outputs]
    .filter(([path, expected]) => !existsSync(path) || readFileSync(path, 'utf-8') !== expected)
    .map(([path]) => `stale: ${relative(repoRoot, path)}`)
  // A renamed or removed layout leaves its gallery slide behind.
  const known = new Set([...layoutCatalog.map((l) => l.name), ...FEATURE_SLIDES])
  const leftovers = readdirSync(slidesDir)
    .filter((f) => f.endsWith('.json') && !known.has(f.replace(/\.json$/, '')))
    .map((f) => `unexpected: ${relative(repoRoot, join(slidesDir, f))} (delete it)`)
  return [...stale, ...leftovers]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    for (const [path, content] of generateOutputs()) writeFileSync(path, content)
  }
  const problems = findStaleOutputs()
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    console.error('Run: pnpm --filter @starside-io/verso-layouts generate')
    process.exit(1)
  }
  console.log(`Layout outputs are up to date (${layoutCatalog.length} layouts).`)
}
