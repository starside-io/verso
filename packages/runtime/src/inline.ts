import { harveyBall, matchHarvey } from './harvey.js'
import { type RawHtml, escapeHtml, raw } from './html.js'
import { typographicChar } from './typography.js'
import { isAbsoluteUrl, safeUrl } from './url.js'

// Inline rich text for human-written fields. Supports **bold**, *italic*,
// _italic_, `code`, [label](url), ~~strike~~, ==highlight==, Harvey balls
// (:harvey-75:), backslash escapes and newlines, and sets quotes, minus signs
// and number spacing (typography.ts; a backslash keeps a straight quote). Every
// other character is HTML-escaped, and every tag in the output is written by
// this file and harvey.ts, so the result is always safe to embed.

const VARIABLE = /\{\{\s*[a-zA-Z_][\w-]*\s*\}\}/y
const ESCAPABLE = /[!-/:-@[-`{-~]/
const WORD = /[\p{L}\p{N}_]/u
const MARKERS: Array<[marker: string, tag: string]> = [
  ['**', 'strong'],
  ['~~', 'del'],
  ['==', 'mark'],
  ['*', 'em'],
  ['_', 'em'],
]
// Markers nested deeper than this are shown literally.
const MAX_DEPTH = 8

const runLength = (s: string, at: number): number => {
  let end = at
  while (s[end] === s[at]) end++
  return end - at
}

/** Length of an escape, {{variable}} or code span at `i`, or 0. */
const opaqueLength = (s: string, i: number): number => {
  const c = s[i]
  if (c === '\\') return ESCAPABLE.test(s[i + 1] ?? '') ? 2 : 0
  if (c === '{') {
    VARIABLE.lastIndex = i
    return VARIABLE.exec(s)?.[0].length ?? 0
  }
  if (c === '`') {
    const ticks = runLength(s, i)
    let j = i + ticks
    while (j < s.length) {
      if (s[j] !== '`') {
        j++
        continue
      }
      const n = runLength(s, j)
      if (n === ticks) return j + n - i
      j += n
    }
  }
  return 0
}

const findCloser = (s: string, from: number, marker: string): number => {
  const c = marker[0] as string
  let i = from
  while (i < s.length) {
    const skip = opaqueLength(s, i)
    if (skip > 0) {
      i += skip
      continue
    }
    if (s[i] !== c) {
      i++
      continue
    }
    const n = runLength(s, i)
    // `*` and `**` share a character: a run of two is never a closer for `*`,
    // and in a run of three the outer marker takes the last characters.
    const fits = marker.length === 2 ? n >= 2 : c === '*' ? n % 2 === 1 : n === 1
    const at = i + n - marker.length
    const tight = !/\s/.test(s[i - 1] ?? ' ')
    const wordEnd = c !== '_' || !WORD.test(s[i + n] ?? '')
    if (fits && tight && wordEnd && at > from) return at
    i += n
  }
  return -1
}

interface LinkMatch {
  label: string
  url: string
  end: number
}

const matchLink = (s: string, start: number): LinkMatch | null => {
  let depth = 0
  let i = start
  for (; i < s.length; i++) {
    const skip = opaqueLength(s, i)
    if (skip > 0) {
      i += skip - 1
      continue
    }
    if (s[i] === '[') depth++
    else if (s[i] === ']' && --depth === 0) break
  }
  if (s[i] !== ']' || s[i + 1] !== '(') return null
  const urlStart = i + 2
  let parens = 1
  let j = urlStart
  for (; j < s.length; j++) {
    if (s[j] === '\n') return null
    if (s[j] === '(') parens++
    else if (s[j] === ')' && --parens === 0) break
  }
  if (parens !== 0) return null
  return { label: s.slice(start + 1, i), url: s.slice(urlStart, j).trim(), end: j + 1 }
}

const renderCode = (span: string): string => {
  const ticks = runLength(span, 0)
  let body = span.slice(ticks, -ticks)
  // Same rule as Markdown: one padding space lets a span hold a backtick.
  if (/^ .*\S.* $/s.test(body)) body = body.slice(1, -1)
  return `<code class="verso-inline-code">${escapeHtml(body)}</code>`
}

const format = (s: string, depth: number, inLink: boolean): string => {
  if (depth > MAX_DEPTH) return escapeHtml(s)
  let out = ''
  let i = 0
  while (i < s.length) {
    const c = s[i] as string
    const opaque = opaqueLength(s, i)
    if (opaque > 0) {
      const span = s.slice(i, i + opaque)
      // An escaped brace becomes an entity so that "\\{{key}}" is not picked up
      // by the variable pass, which runs over the finished HTML.
      if (c === '\\') out += span === '\\{' ? '&#123;' : escapeHtml(span.slice(1))
      else if (c === '`') out += renderCode(span)
      else out += span
      i += opaque
      continue
    }
    if (c === '\n') {
      out += '<br>'
      i++
      continue
    }
    if (c === ':') {
      const ball = matchHarvey(s, i)
      if (ball) {
        out += harveyBall(ball.level)
        i += ball.length
        continue
      }
    }
    if (c === '[' && !inLink) {
      const link = matchLink(s, i)
      if (link) {
        const url = safeUrl(link.url, 'link')
        if (url && link.label) {
          const external = isAbsoluteUrl(url) ? ' target="_blank" rel="noopener noreferrer"' : ''
          out += `<a class="verso-link" href="${escapeHtml(url)}"${external}>${format(link.label, depth + 1, true)}</a>`
        } else {
          out += escapeHtml(s.slice(i, link.end))
        }
        i = link.end
        continue
      }
    }
    const pair = MARKERS.find(([marker]) => s.startsWith(marker, i))
    if (pair) {
      const [marker, tag] = pair
      const from = i + marker.length
      const opens = /\S/.test(s[from] ?? '') && (c !== '_' || !WORD.test(s[i - 1] ?? ''))
      const close = opens ? findCloser(s, from, marker) : -1
      if (close > 0) {
        const cls = tag === 'mark' ? ' class="verso-mark"' : ''
        out += `<${tag}${cls}>${format(s.slice(from, close), depth + 1, inLink)}</${tag}>`
        i = close + marker.length
      } else {
        // Emit the whole run so "**x" cannot be re-read as "*" + "*x".
        const n = Math.max(marker.length, runLength(s, i))
        out += escapeHtml(s.slice(i, i + n))
        i += n
      }
      continue
    }
    out += escapeHtml(typographicChar(s, i))
    i++
  }
  return out
}

/** Format a plain string with inline markers into safe HTML. */
export const inline = (input: string | null | undefined): RawHtml =>
  raw(format(String(input ?? ''), 0, false))

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#123;': '{',
}

/**
 * The same string with its markers removed, for places that show plain text.
 * Links keep their label, Harvey balls become "75%" and newlines become spaces.
 * The result is not escaped.
 */
export const inlineToPlainText = (input: string | null | undefined): string =>
  // `inline` writes every tag and entity itself, so undoing them is exact.
  inline(input)
    .value.replace(/<br>/g, ' ')
    .replace(/<svg class="verso-harvey"[^>]*aria-label="([^"]*)".*?<\/svg>/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|#123);/g, (entity) => ENTITIES[entity] as string)
