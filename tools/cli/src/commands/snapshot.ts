import { resolve } from 'node:path'
import { type SnapshotResult, snapshotDeck } from '@starside-io/verso-build'
import pc from 'picocolors'
import type { DeckIssue } from '../issues.js'
import { countLabel, failProcess, printIssues, printJson, reserveStdout } from '../output.js'
import { log } from '../utils.js'
import { validateRoot } from '../validate.js'

export interface SnapshotCommandOptions {
  dir?: string
  path?: string
  out?: string
  slides?: string
  cols?: string
  json?: boolean
}

const MAX_COLS = 12

/** Issues that stop a deck from loading, as opposed to rendering badly. */
const LOAD_FAILURES = new Set([
  'manifest-missing',
  'manifest-schema',
  'json-invalid',
  'slide-schema',
  'theme-schema',
  'theme-not-found',
  'config-load-failed',
])

const parseCols = (raw = '4'): number => {
  const cols = Number(raw)
  if (!Number.isInteger(cols) || cols < 1 || cols > MAX_COLS) {
    throw new Error(`--cols must be a whole number from 1 to ${MAX_COLS}, got "${raw}".`)
  }
  return cols
}

export const runSnapshot = async (opts: SnapshotCommandOptions = {}): Promise<void> => {
  if (opts.json) reserveStdout()
  const root = resolve(process.cwd(), opts.dir ?? '.')
  const slideIds = opts.slides
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  let result: SnapshotResult
  try {
    result = await snapshotDeck({
      projectRoot: root,
      cols: parseCols(opts.cols),
      ...(opts.path ? { pathId: opts.path } : {}),
      ...(opts.out ? { outDir: resolve(process.cwd(), opts.out) } : {}),
      ...(slideIds?.length ? { slideIds } : {}),
    })
  } catch (err) {
    failProcess()
    // When the deck itself doesn't load, the validator explains why far better
    // than the raw parse error does.
    const issues: DeckIssue[] = (await validateRoot(root)).filter((i) => LOAD_FAILURES.has(i.code))
    const error = issues.length ? 'The deck could not be loaded.' : (err as Error).message
    if (opts.json) {
      printJson({ ok: false, error, issues, sheets: [], slides: [] })
    } else {
      printIssues(issues)
      log.err(error)
    }
    return
  }

  if (opts.json) {
    printJson(result)
    return
  }
  for (const s of result.slides) {
    const mark = s.warnings.length ? pc.yellow('⚠') : pc.green('✓')
    console.log(`  ${mark} ${s.index}. ${pc.bold(s.id)} ${pc.dim(`(${s.layout})`)} ${s.file}`)
    for (const w of s.warnings) console.log(`      ${w}`)
  }
  console.log()
  const flagged = result.slides.filter((s) => s.warnings.length).length
  if (flagged) log.warn(`${countLabel(flagged, 'slide')} with warnings.`)
  log.ok(`Rendered ${countLabel(result.slides.length, 'slide')}. Contact sheets:`)
  for (const sheet of result.sheets) console.log(`  ${sheet}`)
}
