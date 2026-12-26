import { Slide, type z, z as zod } from '@starside-io/verso-schema'
import type { DeckIssue } from './validate.js'

// Reading slide files without letting one broken file take down the rest.

/** `['content', 0, 'items', 2]` becomes `content[0].items[2]`. */
const formatPath = (path: ReadonlyArray<string | number>): string =>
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

/** What a host sends in place of a slide file that is not valid JSON. */
export const unreadableFile = (reason: string): { $error: string } => ({ $error: reason })

export interface SlideFiles {
  slides: Map<string, Slide>
  /** Why a file could not be read, by slide id. */
  unreadable: Map<string, DeckIssue[]>
}

/** Parse slide files, given as filename without extension to JSON content. */
export const parseSlideFiles = (files: Record<string, unknown>): SlideFiles => {
  const slides = new Map<string, Slide>()
  const unreadable = new Map<string, DeckIssue[]>()
  for (const [name, data] of Object.entries(files)) {
    const { id, $error } = (data ?? {}) as { id?: unknown; $error?: unknown }
    const slideId = typeof id === 'string' && id ? id : name
    const file = `slides/${name}.json`
    if (typeof $error === 'string') {
      unreadable.set(slideId, [
        {
          severity: 'error',
          code: 'json-invalid',
          slideId,
          message: `${file} is not valid JSON: ${$error}`,
          hint: 'Look for a missing or extra comma, quote or bracket near that position.',
        },
      ])
      continue
    }
    const parsed = Slide.safeParse(data)
    if (parsed.success) {
      slides.set(parsed.data.id, parsed.data)
      continue
    }
    unreadable.set(
      slideId,
      describeZodError(parsed.error).map(({ path, message }) => ({
        severity: 'error',
        code: 'slide-schema',
        slideId,
        ...(path ? { path } : {}),
        message: `${file}: ${path ? `${path} ` : ''}${message}`,
      })),
    )
  }
  return { slides, unreadable }
}
