import pc from 'picocolors'
import type { DeckIssue } from './issues.js'

/**
 * Reserve stdout for the JSON result. Anything else that logs (a project's
 * verso.config.ts, a dependency) goes to stderr so the output stays parseable.
 */
export const reserveStdout = (): void => {
  console.log = console.error
  console.info = console.error
}

/** Write the command's result. Uses the stream directly, see `reserveStdout`. */
export const printJson = (value: unknown): void => {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
}

/**
 * Mark the process as failed without cutting it short: process.exit() can drop
 * output that is still buffered when stdout is a pipe.
 */
export const failProcess = (): void => {
  process.exitCode = 1
}

/** Report that the command could not do its job, in the format asked for. */
export const reportFailure = (
  json: boolean | undefined,
  error: string,
  extra: object = {},
): void => {
  failProcess()
  if (json) printJson({ ok: false, error, ...extra })
  else console.error(pc.red('✗'), error)
}

/** Print issues grouped by slide, deck-level ones first. */
export const printIssues = (issues: DeckIssue[]): void => {
  const groups = new Map<string, DeckIssue[]>()
  for (const issue of issues) {
    const key = issue.slideId ?? ''
    groups.set(key, [...(groups.get(key) ?? []), issue])
  }
  const ordered = [...groups].sort(([a], [b]) => Number(a !== '') - Number(b !== ''))
  for (const [slideId, group] of ordered) {
    console.log(pc.bold(slideId || 'Deck'))
    for (const i of group) {
      const mark = i.severity === 'error' ? pc.red('✗') : pc.yellow('⚠')
      const where = [i.code, i.path].filter(Boolean).join(' ')
      console.log(`  ${mark} ${i.message} ${pc.dim(`(${where})`)}`)
      if (i.hint) console.log(`    ${pc.dim(i.hint)}`)
    }
    console.log()
  }
}

export const countLabel = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`
