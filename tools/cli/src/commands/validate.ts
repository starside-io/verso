import { resolve } from 'node:path'
import { toReport } from '../issues.js'
import { countLabel, failProcess, printIssues, printJson, reserveStdout } from '../output.js'
import { log } from '../utils.js'
import { validateRoot } from '../validate.js'

export interface ValidateOptions {
  dir?: string
  json?: boolean
  strict?: boolean
}

export const runValidate = async (opts: ValidateOptions = {}): Promise<void> => {
  if (opts.json) reserveStdout()
  const root = resolve(process.cwd(), opts.dir ?? '.')
  const report = toReport(await validateRoot(root), opts.strict)
  if (!report.ok) failProcess()

  if (opts.json) {
    printJson(report)
    return
  }
  printIssues(report.issues)
  const summary = `${countLabel(report.errors, 'error')}, ${countLabel(report.warnings, 'warning')}`
  if (!report.ok) log.err(`Validation failed: ${summary}.`)
  else log.ok(report.warnings ? `Deck is valid: ${summary}.` : 'Deck is valid.')
}
