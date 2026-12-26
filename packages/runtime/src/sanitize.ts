import { escapeHtml } from './html.js'
import { isAbsoluteUrl, safeUrl } from './url.js'

// Allowlist sanitizer for the `html` and `svg` escape-hatch blocks. It has to
// run in Node (SSR, exports) and in the browser, so it does not use DOMParser.
//
// It is safe by construction: input is tokenized and then written out again
// from scratch. Tags and attributes only appear in the output when they are on
// a list below, attribute values are always decoded, checked and re-escaped,
// and all other input can only come out as escaped text. A tokenizer mistake
// therefore costs content, not safety.

const words = (s: string): string[] => s.trim().split(/\s+/)

const HTML_TAGS = new Set(
  words(`a abbr address article aside b bdi bdo blockquote br caption cite code col colgroup dd
    del details dfn div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img ins kbd
    li main mark nav ol p pre q s samp section small span strong sub summary sup table tbody td
    tfoot th thead time tr u ul var wbr`),
)

// Keyed by lowercase name because matching is case-insensitive, with the
// spelling SVG expects as the value. No animation elements: <animate> and
// <set> can rewrite an href after it was checked.
const SVG_TAGS = new Map(
  words(`svg g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath
    title desc a image marker mask clipPath pattern linearGradient radialGradient stop filter
    feGaussianBlur feOffset feMerge feMergeNode feFlood feComposite feColorMatrix feBlend
    feDropShadow foreignObject`).map((t) => [t.toLowerCase(), t]),
)

const VOID_TAGS = new Set(['br', 'col', 'hr', 'img', 'wbr'])
// A new one of these closes the previous one when it is directly open.
const SELF_NESTING = new Set(['p', 'li', 'td', 'th', 'tr', 'dt', 'dd'])

// Removed together with everything inside. Other unknown tags are unwrapped:
// the tag goes, its text stays.
const DROP_WITH_CONTENT = new Set(
  words(`script style iframe object noscript template textarea select noembed noframes xmp
    plaintext math title applet`),
)

const GLOBAL_ATTRS = new Set(['class', 'id', 'style', 'title', 'lang', 'dir', 'role'])
const HTML_ATTRS = new Set(
  words(`alt width height colspan rowspan scope headers start reversed value type datetime open span
    align valign loading decoding`),
)
const SVG_ATTRS = new Map(
  words(`viewBox preserveAspectRatio xmlns version width height x y x1 y1 x2 y2 cx cy r rx ry fx fy
    fr d points pathLength transform transform-origin fill fill-opacity fill-rule stroke stroke-width
    stroke-opacity stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray
    stroke-dashoffset opacity color display visibility overflow clip-path clip-rule mask filter
    paint-order vector-effect shape-rendering text-rendering font-family font-size font-weight
    font-style letter-spacing word-spacing text-anchor dominant-baseline alignment-baseline
    baseline-shift writing-mode text-decoration textLength lengthAdjust startOffset dx dy rotate
    offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod patternUnits
    patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits mask-type
    markerWidth markerHeight markerUnits refX refY orient marker-start marker-mid marker-end
    filterUnits primitiveUnits in in2 result mode operator values type k1 k2 k3 k4 stdDeviation
    flood-color flood-opacity`).map((a) => [a.toLowerCase(), a]),
)
const ID_REF_ATTRS = new Set(['aria-labelledby', 'aria-describedby', 'headers'])

export interface SanitizeOptions {
  /**
   * Token unique to the block. Ids and same-document references are prefixed
   * with it, and <style> elements in the source are kept, scoped to the
   * element that carries it as a class. Without it, <style> is removed.
   */
  idPrefix?: string
}

// ---------------------------------------------------------------- tokenizer

type Token =
  | { kind: 'text'; value: string }
  | { kind: 'open'; name: string; attrs: Map<string, string>; selfClosing: boolean }
  | { kind: 'close'; name: string }
  | { kind: 'style'; css: string }

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  colon: ':',
  semi: ';',
  tab: '\t',
  newline: '\n',
  lpar: '(',
  rpar: ')',
  sol: '/',
  bsol: '\\',
  num: '#',
  period: '.',
  comma: ',',
  excl: '!',
  quest: '?',
  equals: '=',
  percnt: '%',
  commat: '@',
}

const decodeEntities = (s: string): string =>
  s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));?/gi, (m, hex, dec, name) => {
    if (name) return NAMED_ENTITIES[(name as string).toLowerCase()] ?? m
    const code = hex ? Number.parseInt(hex, 16) : Number.parseInt(dec, 10)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })

/** Escape text but keep well-formed entity references such as &rarr;. */
const escapeText = (s: string): string =>
  s
    .replace(/&(?!(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const readTag = (s: string, start: number): { token: Token | null; end: number } => {
  const closing = s[start + 1] === '/'
  let i = start + (closing ? 2 : 1)
  const nameStart = i
  while (i < s.length && !/[\s/>]/.test(s[i] as string)) i++
  const name = s.slice(nameStart, i).toLowerCase()
  const attrs = new Map<string, string>()
  let selfClosing = false
  while (i < s.length && s[i] !== '>') {
    const c = s[i] as string
    if (/[\s/]/.test(c)) {
      selfClosing = c === '/' || (selfClosing && c !== '/')
      i++
      continue
    }
    selfClosing = false
    const attrStart = i
    i++
    while (i < s.length && !/[\s/>=]/.test(s[i] as string)) i++
    const attr = s.slice(attrStart, i).toLowerCase()
    let j = i
    while (/\s/.test(s[j] ?? '')) j++
    let value = ''
    if (s[j] === '=') {
      j++
      while (/\s/.test(s[j] ?? '')) j++
      const quote = s[j]
      if (quote === '"' || quote === "'") {
        const close = s.indexOf(quote, j + 1)
        if (close < 0) return { token: null, end: s.length }
        value = s.slice(j + 1, close)
        i = close + 1
      } else {
        const from = j
        while (j < s.length && !/[\s>]/.test(s[j] as string)) j++
        value = s.slice(from, j)
        i = j
      }
    }
    // The first occurrence wins, as in the HTML parser.
    if (!attrs.has(attr)) attrs.set(attr, value)
  }
  if (i >= s.length) return { token: null, end: s.length }
  return {
    token: closing ? { kind: 'close', name } : { kind: 'open', name, attrs, selfClosing },
    end: i + 1,
  }
}

const tokenize = (s: string): Token[] => {
  const tokens: Token[] = []
  // Tracks whether <title> is SVG's tooltip or the HTML document title.
  let svgDepth = 0
  let i = 0
  while (i < s.length) {
    const lt = s.indexOf('<', i)
    if (lt < 0) {
      tokens.push({ kind: 'text', value: s.slice(i) })
      break
    }
    if (lt > i) tokens.push({ kind: 'text', value: s.slice(i, lt) })
    if (s.startsWith('<!--', lt)) {
      const end = s.indexOf('-->', lt + 4)
      i = end < 0 ? s.length : end + 3
      continue
    }
    if (/^<(?:[!?]|\/[^a-z])/i.test(s.slice(lt, lt + 3))) {
      const end = s.indexOf('>', lt)
      i = end < 0 ? s.length : end + 1
      continue
    }
    if (!/^<\/?[a-z]/i.test(s.slice(lt, lt + 3))) {
      tokens.push({ kind: 'text', value: '<' })
      i = lt + 1
      continue
    }
    const { token, end } = readTag(s, lt)
    i = end
    if (!token) continue
    if (token.kind === 'open') {
      const { name } = token
      const drop = DROP_WITH_CONTENT.has(name) && !(name === 'title' && svgDepth > 0)
      if (drop) {
        if (token.selfClosing && svgDepth > 0) continue
        const closer = new RegExp(`</${name}[\\s/>]`, 'gi')
        closer.lastIndex = i
        const m = closer.exec(s)
        if (name === 'style') tokens.push({ kind: 'style', css: s.slice(i, m?.index) })
        if (!m) break
        const gt = s.indexOf('>', m.index)
        i = gt < 0 ? s.length : gt + 1
        continue
      }
      if (name === 'svg' && !token.selfClosing) svgDepth++
    } else if (token.kind === 'close' && token.name === 'svg' && svgDepth > 0) {
      svgDepth--
    }
    tokens.push(token)
  }
  return tokens
}

// ---------------------------------------------------------------------- css

const VARIABLE = /\{\{\s*[a-zA-Z_][\w-]*\s*\}\}/g

const stripCssComments = (s: string): string =>
  s.replace(
    /("(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)|\/\*[\s\S]*?(?:\*\/|$)/g,
    (_, str) => (str ? str : ' '),
  )

const decodeCssEscapes = (s: string): string =>
  s.replace(/\\(?:([0-9a-f]{1,6})\s?|([\s\S]))/gi, (_, hex, ch) => {
    if (!hex) return ch
    const code = Number.parseInt(hex, 16)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })

/** Index just past a quoted string that starts at `i`. */
const skipCssString = (s: string, i: number): number => {
  const quote = s[i]
  let j = i + 1
  while (j < s.length && s[j] !== quote && s[j] !== '\n') j += s[j] === '\\' ? 2 : 1
  return Math.min(j + 1, s.length)
}

/** First index at or after `from` holding one of `stops`, outside strings and brackets. */
const findTop = (s: string, from: number, stops: string): number => {
  let depth = 0
  let i = from
  while (i < s.length) {
    const c = s[i] as string
    if (c === '"' || c === "'") {
      i = skipCssString(s, i)
      continue
    }
    if (c === '\\') {
      i += 2
      continue
    }
    if (depth === 0 && stops.includes(c)) return i
    if (c === '(' || c === '[') depth++
    else if ((c === ')' || c === ']') && depth > 0) depth--
    i++
  }
  return s.length
}

const splitTop = (s: string, sep: string): string[] => {
  const out: string[] = []
  let from = 0
  while (from <= s.length) {
    const at = findTop(s, from, sep)
    out.push(s.slice(from, at))
    from = at + 1
  }
  return out
}

/** Index of the `}` that matches the `{` at `open`, or the end of input. */
const matchBrace = (s: string, open: number): number => {
  let depth = 0
  let i = open
  while (i < s.length) {
    const c = s[i]
    if (c === '"' || c === "'") {
      i = skipCssString(s, i)
      continue
    }
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i
    i++
  }
  return s.length
}

/**
 * True when quotes and brackets close properly and nothing ends on a lone
 * backslash. Text that fails this could swallow the "}" or ";" written after
 * it and pull the next rule out of its scope.
 */
const isBalanced = (s: string): boolean => {
  const open: string[] = []
  let i = 0
  while (i < s.length) {
    const c = s[i] as string
    if (c === '\\') {
      if (i + 1 >= s.length) return false
      i += 2
      continue
    }
    if (c === '"' || c === "'") {
      const end = skipCssString(s, i)
      if (end - i < 2 || s[end - 1] !== c) return false
      i = end
      continue
    }
    if (c === '(') open.push(')')
    else if (c === '[') open.push(']')
    else if ((c === ')' || c === ']') && open.pop() !== c) return false
    i++
  }
  return open.length === 0
}

const CSS_DANGER = /expression\(|javascript:|vbscript:|-moz-binding|behavior:|progid:|@import/
const URL_CALL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/gi

type RefMap = (id: string) => string

/** Return a safe version of one CSS value, or null when it must be dropped. */
const safeCssValue = (input: string, ref: RefMap): string | null => {
  const value = stripCssComments(input).trim()
  if (!isBalanced(value)) return null
  if (/[{};]/.test(value.replace(VARIABLE, '').replace(URL_CALL, ''))) return null
  const decoded = decodeCssEscapes(value)
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters can hide keywords
  const flat = decoded.replace(/[\u0000-\u0020\u007f-\u009f]/g, '').toLowerCase()
  if (CSS_DANGER.test(flat)) return null
  const calls = flat.split('url(').length - 1
  if (calls === 0) return value
  if (value.includes('\\')) return null
  let seen = 0
  let ok = true
  const out = value.replace(URL_CALL, (_, a, b, c) => {
    seen++
    const target = ((a ?? b ?? c ?? '') as string).trim()
    if (/^#[\w:.-]+$/.test(target)) return `url(#${ref(target.slice(1))})`
    const url = safeUrl(target, 'image')
    if (!url) {
      ok = false
      return ''
    }
    // Quotes and angle brackets are common in inline SVG data URLs.
    const encoded = url.replace(/["<>]/g, (ch) => encodeURIComponent(ch))
    return `url("${encoded}")`
  })
  return ok && seen === calls ? out : null
}

const safeDeclarations = (
  body: string,
  ref: RefMap,
  rename?: (prop: string, value: string) => string,
): string => {
  const out: string[] = []
  // {{variables}} are allowed in values, so hide their braces from the scan.
  const masked = body.replace(VARIABLE, (m) => '_'.repeat(m.length))
  let i = 0
  while (i < body.length) {
    const stop = findTop(masked, i, ';{}')
    if (masked[stop] === '{') {
      // Nested rule. Not supported: drop it with its selector.
      i = matchBrace(masked, stop) + 1
      continue
    }
    const text = body.slice(i, stop)
    i = stop + 1
    const m = /^\s*(-{0,2}[a-z_][\w-]*)\s*:([\s\S]*)$/i.exec(text)
    if (!m) continue
    const prop = m[1] as string
    if (/^(?:behavior|-moz-binding)$/i.test(prop)) continue
    const value = safeCssValue(m[2] as string, ref)
    if (!value) continue
    out.push(`${prop}:${rename ? rename(prop, value) : value}`)
  }
  return out.join(';')
}

const scopeSelector = (selector: string, scope: string): string | null => {
  const s = selector.trim().replace(/#(-?[a-z_][\w-]*)/gi, `#${scope}-$1`)
  if (!s || /[<{}@;]/.test(s) || !isBalanced(s)) return null
  const root = `.${scope}`
  const m = /^(?::root|:scope|:host|html|body|&)(?![\w-])/i.exec(s)
  if (!m) return /^[+~|]/.test(s) ? null : `${root} ${s}`
  const rest = s.slice(m[0].length)
  // ":root + .x" would reach the siblings of the block.
  if (/^(?:[^\s+~>([]|\([^)]*\)|\[[^\]]*\])*\s*[+~|]/.test(rest)) return null
  // Collapse "html body .x" to a single root.
  const again = /^\s+(?:html|body)(?![\w-])/i.exec(rest)
  return again ? scopeSelector(rest.trim(), scope) : `${root}${rest}`
}

/**
 * Prefix every selector in `css` with `.scope` so it only reaches the block
 * that carries the class. Keeps @media, @container and @keyframes (keyframe
 * names are prefixed too) and drops every other at-rule and nested rules.
 */
export const scopeCss = (css: string, scope: string): string => {
  const source = stripCssComments(css.replace(VARIABLE, ' ')).replace(
    /<!--|-->|<!\[CDATA\[|\]\]>/g,
    ' ',
  )
  const ref: RefMap = (id) => `${scope}-${id}`
  const frames = new Set(
    [...source.matchAll(/@(?:-webkit-)?keyframes\s+([a-z_][\w-]*)/gi)].map((m) => m[1] as string),
  )
  const rename = (prop: string, value: string): string =>
    /^(-webkit-)?animation(-name)?$/i.test(prop)
      ? value.replace(/(?<![\w-])[a-z_][\w-]*/gi, (id) => (frames.has(id) ? ref(id) : id))
      : value

  const blocks = (text: string, each: (prelude: string, body: string) => string): string => {
    let out = ''
    let i = 0
    while (i < text.length) {
      const stop = findTop(text, i, ';{}')
      if (text[stop] !== '{') {
        // An at-statement such as @import, or a stray brace.
        i = stop + 1
        continue
      }
      const end = matchBrace(text, stop)
      out += each(text.slice(i, stop).trim(), text.slice(stop + 1, end))
      i = end + 1
    }
    return out
  }

  const rule = (prelude: string, body: string): string => {
    const at = /^@([\w-]+)\s*([\s\S]*)$/.exec(prelude)
    if (prelude.startsWith('@') && !at) return ''
    if (at) {
      const name = (at[1] as string).toLowerCase()
      const params = (at[2] as string).trim()
      if (name === 'media' || name === 'container') {
        if (!isBalanced(params) || /[\\@]|url\(/i.test(params)) return ''
        const inner = blocks(body, rule)
        return inner ? `@${name} ${params}{${inner}}` : ''
      }
      if (name === 'keyframes' || name === '-webkit-keyframes') {
        if (!frames.has(params)) return ''
        const steps = blocks(body, (step, decls) =>
          /^(?:from|to|[\d.]+%)(?:\s*,\s*(?:from|to|[\d.]+%))*$/i.test(step)
            ? `${step}{${safeDeclarations(decls, ref)}}`
            : '',
        )
        return `@${name} ${ref(params)}{${steps}}`
      }
      return ''
    }
    const selectors = splitTop(prelude, ',')
      .map((s) => scopeSelector(s, scope))
      .filter((s): s is string => s !== null)
    const decls = safeDeclarations(body, ref, rename)
    return selectors.length && decls ? `${selectors.join(',')}{${decls}}` : ''
  }

  // The result goes inside <style>, where "</style" ends the element. Keep "<"
  // only where it can be a range operator, as in "(width < 600px)".
  return blocks(source, rule).replace(/<+(?=[^\s\d=])/g, '')
}

// --------------------------------------------------------------- serializer

const attribute = (name: string, value: string): string => ` ${name}="${escapeHtml(value)}"`

const sanitize = (source: string, svgOnly: boolean, options: SanitizeOptions): string => {
  const { idPrefix } = options
  const tokens = tokenize(source)

  const ids = new Set<string>()
  for (const t of tokens) {
    const id = t.kind === 'open' ? t.attrs.get('id') : undefined
    if (id) ids.add(decodeEntities(id).trim())
  }
  const ref: RefMap = (id) => (idPrefix && ids.has(id) ? `${idPrefix}-${id}` : id)

  const renderAttrs = (tag: string, attrs: Map<string, string>, svg: boolean): string => {
    let out = ''
    for (const [name, rawValue] of attrs) {
      const value = decodeEntities(rawValue)
      if (name === 'href' || name === 'xlink:href') {
        // Old SVG spells it xlink:href. Emit the modern name, once.
        if (name === 'xlink:href' && attrs.has('href')) continue
        const target = value.trim()
        if (svg && tag !== 'a' && tag !== 'image') {
          if (/^#[\w:.-]+$/.test(target)) out += attribute('href', `#${ref(target.slice(1))}`)
          continue
        }
        if (tag !== 'a' && tag !== 'image') continue
        const url = safeUrl(target, tag === 'a' ? 'link' : 'image')
        if (!url) continue
        out += attribute('href', url.startsWith('#') ? `#${ref(url.slice(1))}` : url)
        if (tag === 'a' && isAbsoluteUrl(url)) out += ' target="_blank" rel="noopener noreferrer"'
        continue
      }
      if (name === 'src') {
        const url = tag === 'img' ? safeUrl(value, 'image') : null
        if (url) out += attribute('src', url)
        continue
      }
      if (name === 'style') {
        const css = safeDeclarations(stripCssComments(value), ref)
        if (css) out += attribute('style', css)
        continue
      }
      if (name === 'id') {
        const id = value.trim()
        if (/^[a-z_][\w:.-]*$/i.test(id)) out += attribute('id', ref(id))
        continue
      }
      if (ID_REF_ATTRS.has(name)) {
        out += attribute(name, words(value).map(ref).join(' '))
        continue
      }
      if (GLOBAL_ATTRS.has(name) || /^aria-[a-z]+$/.test(name)) {
        out += attribute(name, value)
        continue
      }
      if (svg) {
        const canonical = SVG_ATTRS.get(name)
        const safe = canonical ? safeCssValue(value, ref) : null
        if (canonical && safe !== null) out += attribute(canonical, safe)
        continue
      }
      if (HTML_ATTRS.has(name)) out += attribute(name, value)
    }
    return out
  }

  let styles = ''
  let out = ''
  const stack: string[] = []
  const inSvg = (): boolean => {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i] === 'foreignObject') return false
      if (stack[i] === 'svg') return true
    }
    return false
  }
  const closeTo = (depth: number): void => {
    while (stack.length > depth) out += `</${stack.pop()}>`
  }

  for (const t of tokens) {
    if (t.kind === 'style') {
      // Hoisted in front of the markup: inside <svg> the parser would not
      // treat its content as raw text.
      if (idPrefix) styles += scopeCss(t.css, idPrefix)
      continue
    }
    if (svgOnly && stack.length === 0 && !(t.kind === 'open' && t.name === 'svg')) continue
    if (t.kind === 'text') {
      out += escapeText(t.value)
      continue
    }
    if (t.kind === 'close') {
      const name = SVG_TAGS.get(t.name) ?? t.name
      const at = stack.lastIndexOf(name)
      if (at >= 0) closeTo(at)
      continue
    }
    // An <svg> opens SVG context, so its own attributes follow SVG rules.
    const svg = inSvg() || t.name === 'svg'
    const name = svg ? SVG_TAGS.get(t.name) : HTML_TAGS.has(t.name) ? t.name : undefined
    if (!name) continue
    if (!svg && SELF_NESTING.has(name) && stack[stack.length - 1] === name) {
      closeTo(stack.length - 1)
    }
    out += `<${name}${renderAttrs(name, t.attrs, svg)}`
    if (svg && t.selfClosing) {
      out += '/>'
      continue
    }
    out += '>'
    if (!VOID_TAGS.has(name)) stack.push(name)
  }
  closeTo(0)
  return (styles ? `<style>${styles}</style>` : '') + out
}

/** Sanitize an HTML fragment. The result has balanced tags. */
export const sanitizeHtml = (source: string, options: SanitizeOptions = {}): string =>
  sanitize(source, false, options)

/** Sanitize SVG markup. Anything outside an <svg> element is removed. */
export const sanitizeSvg = (source: string, options: SanitizeOptions = {}): string =>
  sanitize(source, true, options)
