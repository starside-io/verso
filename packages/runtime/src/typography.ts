import type { ContentBlock } from '@starside-io/verso-schema'

// Typographic detail for human-written text: curly quotes, a true minus sign,
// and numbers that stay on the line of the word they count. Applied while
// rendering, so sources keep the characters that are easy to type. Code, svg
// and html blocks never pass through here.

const MINUS = '\u2212'
const NBSP = '\u00a0'

// Inline markers are not part of the text, so context is read through them.
const MARKER = /[*_~]/
const OPENS_AFTER = /[\s([{\-/=\u2014\u2013\u201c\u2018]/

/** The nearest character before `i` that is not an inline marker. */
const before = (s: string, i: number): string => {
  let j = i - 1
  for (; j >= 0; j--) {
    if (s[j] === '=' && s[j - 1] === '=') j--
    else if (!MARKER.test(s[j] as string)) break
  }
  return s[j] ?? ''
}

// "-5", "-$3M", "-.5" at the start of a word. Not "2026-01" or "A-4".
const NEGATIVE = /^-[*_]*[$\u20ac\u00a3\u00a5\u20b9]?\.?\d/
const SIGN_AFTER = /[\s(~<>\u2248/]/

const COUNT = /(?:^|[^\w.,-])[$\u20ac\u00a3\u00a5\u20b9]?(\d[\d.,]*)(?:[KMBT%x]|bn|mn)?[*_~=]*$/
const UNIT = /^[*_~=]*(\p{L}{1,12})(?![\p{L}])/u
const YEAR = /^(?:19|20)\d\d$/
// Words that follow a number without belonging to it.
const LINK =
  /^(?:a|an|and|are|as|at|be|but|by|do|for|from|has|have|if|in|into|is|it|of|on|or|per|so|than|that|the|then|to|was|were|when|which|while|with|against|after|before|until|not|no)$/i

/** Replacement for the character at `i` of `s`, or the character itself. */
export const typographicChar = (s: string, i: number, quotesOnly = false): string => {
  const c = s[i] as string
  if (c === '"' || c === "'") {
    const prev = before(s, i)
    const opens = prev === '' || OPENS_AFTER.test(prev)
    if (c === '"') {
      if (opens) return '\u201c'
      // 24" is a measure unless a quotation is open.
      if (/\d/.test(prev) && !/(?:^|[\s([])["\u201c][^"]*$/.test(s.slice(0, i))) return c
      return '\u201d'
    }
    // '90s and 'tis are apostrophes, the rest at the start of a word opens.
    return opens && !/^'(?:\d\ds?\b|tis\b|twas\b)/i.test(s.slice(i, i + 6)) ? '\u2018' : '\u2019'
  }
  if (quotesOnly) return c
  if (c === '-') {
    const prev = before(s, i)
    return (prev === '' || SIGN_AFTER.test(prev)) && NEGATIVE.test(s.slice(i, i + 8)) ? MINUS : c
  }
  if (c === ' ') {
    const count = COUNT.exec(s.slice(Math.max(0, i - 24), i))
    if (!count || YEAR.test(count[1] as string)) return c
    const word = UNIT.exec(s.slice(i + 1, i + 20))?.[1]
    return word && !LINK.test(word) ? NBSP : c
  }
  return c
}

/** The whole string at once, for text that takes no inline formatting. */
export const typographic = (text: string, quotesOnly = false): string => {
  let out = ''
  for (let i = 0; i < text.length; i++) out += typographicChar(text, i, quotesOnly)
  return out
}

const deep = (value: unknown): unknown => {
  if (typeof value === 'string') return typographic(value, true)
  if (Array.isArray(value)) return value.map(deep)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v)]))
}

/**
 * Curly quotes in the words of a chart, which does not use inline formatting.
 * Every string changes alike, so `highlight` still names its category.
 */
export const typographicChart = <B extends ContentBlock>(block: B): B => deep(block) as B
