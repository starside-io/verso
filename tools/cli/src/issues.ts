import { type z, z as zod } from '@starside-io/verso-schema'

/** Shared contract with `validateDeck` in `@starside-io/verso-runtime`. */
export interface DeckIssue {
  severity: 'error' | 'warning'
  code: string
  slideId?: string
  path?: string
  message: string
  hint?: string
}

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

const issueKey = (i: DeckIssue): string => [i.code, i.slideId ?? '', i.path ?? ''].join('\0')

/**
 * Append `extra` to `base`, dropping entries `base` already reports (same code,
 * slide and path). Entries within one source are never dropped: two different
 * problems can legitimately sit at the same path.
 */
export const mergeIssues = (base: DeckIssue[], extra: DeckIssue[]): DeckIssue[] => {
  const seen = new Set(base.map(issueKey))
  return [...base, ...extra.filter((i) => !seen.has(issueKey(i)))]
}

/** `['content', 0, 'items', 2]` becomes `content[0].items[2]`. */
export const formatPath = (path: ReadonlyArray<string | number>): string =>
  path.reduce<string>((out, key) => {
    if (typeof key === 'number') return `${out}[${key}]`
    return out ? `${out}.${key}` : key
  }, '')

const describe = (issue: z.ZodIssue): string => {
  const { ZodIssueCode } = zod
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      return issue.received === 'undefined'
        ? `is required (expected ${issue.expected})`
        : `expected ${issue.expected}, got ${issue.received}`
    case ZodIssueCode.invalid_enum_value:
      return `got "${issue.received}", expected one of: ${issue.options.join(', ')}`
    case ZodIssueCode.invalid_literal:
      return `expected ${JSON.stringify(issue.expected)}, got ${JSON.stringify(issue.received)}`
    case ZodIssueCode.unrecognized_keys:
      return `has unknown ${issue.keys.length === 1 ? 'key' : 'keys'}: ${issue.keys.join(', ')}`
    default:
      return issue.message
  }
}

/**
 * Flatten a ZodError to one entry per problem. For a union, zod reports every
 * branch's failure; we keep the branch that got furthest (deepest path, then
 * fewest problems), which is the one the author was aiming for.
 */
export const describeZodError = (error: z.ZodError): Array<{ path: string; message: string }> =>
  error.issues.flatMap((issue) => {
    if (issue.code === zod.ZodIssueCode.invalid_union) {
      const depth = (e: z.ZodError) => Math.max(...e.issues.map((i) => i.path.length))
      const wrongType = (e: z.ZodError) =>
        e.issues.every((i) => i.code === 'invalid_type' && i.path.length === issue.path.length)
      const branches = [...issue.unionErrors].sort(
        (a, b) => depth(b) - depth(a) || a.issues.length - b.issues.length,
      )
      if (branches[0] && !branches.every(wrongType)) return describeZodError(branches[0])
      const expected = branches.flatMap((e) =>
        e.issues.map((i) => (i.code === 'invalid_type' ? i.expected : '')),
      )
      const received = branches[0]?.issues[0]
      return [
        {
          path: formatPath(issue.path),
          message: `expected ${[...new Set(expected)].join(' or ')}, got ${
            received?.code === 'invalid_type' ? received.received : 'something else'
          }`,
        },
      ]
    }
    const path = formatPath(issue.path)
    // Custom refinements are already full sentences that name the slide.
    return [{ path, message: describe(issue) }]
  })
