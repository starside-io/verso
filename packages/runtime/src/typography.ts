import type { ContentBlock } from '@starside-io/verso-schema'

// Typographic detail for human-written text: curly quotes, a true minus sign,
// and numbers that stay on the line of their unit. Applied while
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
const WORD = /^[*_~=]*(\p{L}{1,12})(?![\p{L}])/u
const YEAR = /^(?:19|20)\d\d$/
// Units only. Gluing a number to any word that follows ("$24M without") leaves
// lines that break early and says nothing: what counts is that "8" and "km" or
// "1" and "February" are one expression.
const UNIT = new RegExp(
  `^(?:${[
    // Magnitudes, currencies and shares.
    'k|m|mn|b|bn|t|tn|thousand|million|billion|trillion|dozen',
    'usd|eur|gbp|chf|jpy|cny|inr|sgd|aud|cad|dollars?|euros?|pounds?|cents?',
    'percent|points?|pts?|pp|bps?|x|times',
    // Time.
    'ms|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|wks?|months?|quarters?|years?|yrs?|am|pm',
    // Measures.
    'mm|cm|km|metres?|meters?|kilometres?|kilometers?|miles?|mi|ft|feet|inch|inches|ha|hectares?|acres?',
    'mg|g|kg|lbs?|tons?|tonnes?|ml|l|litres?|liters?',
    'w|kw|mw|gw|wh|kwh|mwh|gwh|twh|v|a|hz|khz|mhz|ghz|c|f|bytes?|kb|mb|gb|tb|pb',
    'fte|ftes',
  ].join('|')})$`,
  'i',
)

// The month of a date, capitalised: "12 may leave" is not one.
const MONTH =
  /^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)$/

// "61% to 76%", "3.9 to 7.7 weeks", "2027 to 2030": a short range is one
// expression too. A longer one ("$1,250,000 to $2,000,000") may break.
const AMOUNT = '[$\u20ac\u00a3\u00a5\u20b9]?\\d[\\d.,]{0,5}(?:[KMBTx%]|bn|mn)?'
const FROM = new RegExp(`(?:^|[^\\w.,-])${AMOUNT}[*_~=]*$`)
const FROM_TO = new RegExp(`(?:^|[^\\w.,-])${AMOUNT}[*_~=]* to$`)
const TO = new RegExp(`^(to )?[*_~=]*${AMOUNT}(?![\\w])`)

/** Whether the space between `left` and `right` is inside a range. */
const isInRange = (left: string, right: string): boolean => {
  const match = TO.exec(right)
  return match !== null && (match[1] ? FROM : FROM_TO).test(left)
}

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
    if (isInRange(s.slice(Math.max(0, i - 20), i), s.slice(i + 1, i + 20))) return NBSP
    const count = COUNT.exec(s.slice(Math.max(0, i - 24), i))
    if (!count || YEAR.test(count[1] as string)) return c
    const word = WORD.exec(s.slice(i + 1, i + 20))?.[1]
    // "5 a year" and "3 in 10" are words, "5 A" is a unit.
    return word && word !== 'a' && (UNIT.test(word) || MONTH.test(word)) ? NBSP : c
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
