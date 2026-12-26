import { join, resolve } from 'node:path'
import { flattenContent, flattenSlots } from '@starside-io/verso-core'
import { migrateSlideToSlots } from '@starside-io/verso-layouts'
import {
  type LayoutDef,
  formatIssues,
  isBlockingIssue,
  mapContentToSlots,
  validateSlide,
} from '@starside-io/verso-runtime'
import { Slide } from '@starside-io/verso-schema'
import pc from 'picocolors'
import { countLabel, printIssues, printJson, reportFailure, reserveStdout } from '../output.js'
import { type LoadedProject, loadProject } from '../project.js'
import { log, readJson, writeJsonAtomic } from '../utils.js'

/** Deck format that has named slots. Decks without a version predate them. */
export const SCHEMA_VERSION = 2

export interface MigrateOptions {
  dir?: string
  dryRun?: boolean
  json?: boolean
}

export interface MigratedSlide {
  id: string
  file: string
  layout: string
  /** `skipped` slides still use `content` and need a person to look at them. */
  status: 'migrated' | 'unchanged' | 'skipped'
  /** Blocks per slot, for migrated slides. */
  slots?: Record<string, number>
  /** Why the slide is unchanged or skipped. */
  reason?: string
  warnings: string[]
}

/** The `--json` output of `verso migrate`. */
export interface MigrateReport {
  ok: true
  dryRun: boolean
  schemaVersion: { from: number | null; to: number }
  migrated: number
  skipped: number
  slides: MigratedSlide[]
}

type Json = Record<string, unknown>

/** Swap `content` for `slots` in place, so the rest of the file keeps its order. */
const replaceContent = (raw: Json, next: Slide): Json => {
  const out: Json = {}
  for (const [key, value] of Object.entries(raw)) {
    if (key !== 'content') out[key] = value
    else {
      out.slots = next.slots
      if (next.content.length > 0) out.content = next.content
    }
  }
  return out
}

/**
 * Paths on which the slide would come out differently. The positional mapping
 * used to run on the blocks left after path filtering, slots are fixed.
 */
const changedPaths = (
  before: Slide,
  after: Slide,
  layout: LayoutDef,
  pathIds: string[],
): string[] =>
  pathIds.filter((pathId) => {
    const blocks = flattenContent(before, pathId)
    const old = Object.entries(mapContentToSlots(layout, blocks)).flatMap(([name, indices]) =>
      indices.length ? [[name, indices.map((i) => blocks[i])]] : [],
    )
    const now = Object.entries(flattenSlots(after, pathId)).flatMap(([name, entries]) =>
      entries.length ? [[name, entries.map((e) => e.block)]] : [],
    )
    const key = (entries: unknown[][]) =>
      JSON.stringify([...entries].sort((a, b) => String(a[0]).localeCompare(String(b[0]))))
    return key(old) !== key(now)
  })

const migrateSlide = (
  project: LoadedProject,
  parsed: Slide,
  raw: Json,
  pathIds: string[],
): { result: MigratedSlide; output?: Json } => {
  const base = {
    id: parsed.id,
    file: `slides/${parsed.id}.json`,
    layout: parsed.layout,
    warnings: [],
  }
  const stay = (status: 'unchanged' | 'skipped', reason: string) => ({
    result: { ...base, status, reason },
  })
  if (parsed.slots) return stay('unchanged', 'Already uses slots.')
  if (parsed.content.length === 0) return stay('unchanged', 'Has no content.')
  const layout = project.registry.layouts.get(parsed.layout)
  if (!layout) return stay('skipped', `Layout "${parsed.layout}" does not exist.`)
  if (!layout.meta) return stay('unchanged', `Layout "${parsed.layout}" declares no slots.`)

  // Works on the raw JSON so fields the schema does not know survive.
  const source = { ...raw, content: raw.content, layout: parsed.layout } as unknown as Slide
  const next = migrateSlideToSlots(source, layout)
  if (next === source) return stay('unchanged', `Layout "${parsed.layout}" shows no blocks.`)

  const blocking = validateSlide(Slide.parse(next), project.registry).filter(isBlockingIssue)
  if (blocking.length > 0) return stay('skipped', formatIssues(blocking))

  const changed = changedPaths(source, next, layout, pathIds)
  const warnings = changed.length
    ? [
        `Blocks gated by path_include or path_exclude move to another place on path ${changed.join(', ')}. Compare it with "verso snapshot --path <id>".`,
      ]
    : []
  if (next.content.length > 0) {
    warnings.push(
      `${countLabel(next.content.length, 'block')} the layout never showed stayed in "content".`,
    )
  }
  const slots = Object.fromEntries(Object.entries(next.slots ?? {}).map(([k, v]) => [k, v.length]))
  return {
    result: { ...base, status: 'migrated', slots, warnings },
    output: replaceContent(raw, next),
  }
}

export const runMigrate = async (opts: MigrateOptions = {}): Promise<void> => {
  if (opts.json) reserveStdout()
  const root = resolve(process.cwd(), opts.dir ?? '.')
  const project = await loadProject(root)
  // A deck that does not load could only be converted in part.
  if (!project.manifest || project.issues.length > 0) {
    if (!opts.json) printIssues(project.issues)
    return reportFailure(opts.json, 'The deck could not be loaded. Nothing was changed.', {
      issues: project.issues,
    })
  }

  const pathIds = [...new Set([...Object.keys(project.manifest.paths), 'full'])]
  const writes = new Map<string, Json>()
  const slides: MigratedSlide[] = []
  for (const parsed of project.slides.values()) {
    const file = join(root, 'slides', `${parsed.id}.json`)
    const { result, output } = migrateSlide(project, parsed, readJson<Json>(file), pathIds)
    slides.push(result)
    if (output) writes.set(file, output)
  }

  const from = project.manifest.schema_version ?? null
  const to = Math.max(from ?? 0, SCHEMA_VERSION)
  if (from !== to) {
    const deckPath = join(root, 'deck.json')
    const { $schema, ...deck } = readJson<Json>(deckPath)
    writes.set(deckPath, { ...($schema ? { $schema } : {}), ...deck, schema_version: to })
  }

  const report: MigrateReport = {
    ok: true,
    dryRun: opts.dryRun === true,
    schemaVersion: { from, to },
    migrated: slides.filter((s) => s.status === 'migrated').length,
    skipped: slides.filter((s) => s.status === 'skipped').length,
    slides,
  }
  if (!opts.dryRun) {
    try {
      for (const [path, value] of writes) writeJsonAtomic(path, value)
    } catch (err) {
      return reportFailure(opts.json, (err as Error).message)
    }
  }

  if (opts.json) {
    printJson(report)
    return
  }
  const marks = { migrated: pc.green('✓'), unchanged: pc.dim('-'), skipped: pc.yellow('⚠') }
  for (const s of slides) {
    const detail = s.slots
      ? Object.entries(s.slots)
          .map(([name, n]) => `${name}: ${n}`)
          .join(', ')
      : s.reason
    console.log(`  ${marks[s.status]} ${pc.bold(s.id)} ${pc.dim(`(${s.layout})`)} ${detail}`)
    for (const w of s.warnings) console.log(`      ${pc.yellow(w)}`)
  }
  console.log()
  const verb = opts.dryRun ? 'Would migrate' : 'Migrated'
  log.ok(`${verb} ${countLabel(report.migrated, 'slide')}.`)
  if (report.skipped) log.warn(`${countLabel(report.skipped, 'slide')} skipped, see above.`)
}
