import { z } from 'zod'

// Harvey balls are written inline, as `:harvey-75:`, so a table cell stays a
// plain string and the same token works in every field with inline formatting.
export const HARVEY_LEVELS = [0, 25, 50, 75, 100] as const
export type HarveyLevel = (typeof HARVEY_LEVELS)[number]

// Anything that is clearly meant as a ball, so that a typo is reported instead
// of being printed as text. A backslash in front keeps the token literal.
const ATTEMPT = /(?<!\\):harvey[^\s:]*:/gi
const VALID = new Set(HARVEY_LEVELS.map((level) => `:harvey-${level}:`))

/** The Harvey ball tokens in a text that name no existing level. */
export const invalidHarveyBalls = (text: string): string[] =>
  (text.match(ATTEMPT) ?? []).filter((token) => !VALID.has(token))

/** A table cell: text with inline formatting and Harvey balls. */
export const TableCell = z.string().superRefine((text, ctx) => {
  for (const token of invalidHarveyBalls(text)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `"${token}" is not a Harvey ball, use one of ${[...VALID].join(', ')}`,
    })
  }
})
