import type { DeckIssue } from '@starside-io/verso-runtime'

export { describeZodError } from '@starside-io/verso-runtime'
export type { DeckIssue }

export interface ValidationReport {
  ok: boolean
  errors: number
  warnings: number
  issues: DeckIssue[]
}

export const toReport = (issues: DeckIssue[], strict = false): ValidationReport => {
  const errors = issues.filter((i) => i.severity === 'error').length
  const warnings = issues.length - errors
  return { ok: errors === 0 && (!strict || warnings === 0), errors, warnings, issues }
}
