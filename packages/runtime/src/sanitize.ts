import { type RefMap, sanitizeCssValue, sanitizeStyle, scopeCss } from './css.js'
import { escapeHtml } from './html.js'
import { isAbsoluteUrl, safeUrl } from './url.js'

export { scopeCss }

// Allowlist sanitizer for the `html` and `svg` escape-hatch blocks. It has to
// run in Node (SSR, exports) and in the browser, so it does not use DOMParser.
//
// Two properties make the output safe whatever the input looks like:
//
// 1. It is written from scratch. Tags and attributes only appear when they are
//    on a list below, values are decoded, checked and escaped again, and "<",
//    ">" and quotes from anywhere else come out as entities. Misreading the
//    input therefore costs content, not safety.
// 2. It obeys the content model of HTML. The browser closes and moves elements
//    on its own when they are nested in ways HTML does not allow (a <table>
//    directly in a <table>, an <li> in the <div> of another <li>). An end tag
//    written for an element the browser already closed would then close one of
//    ours, and the rest of the block would land outside its slide. `Writer`
//    applies those rules first, so the browser finds nothing left to repair.
//    sanitize-fuzz.test.ts holds it to that with a real HTML parser.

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
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
// These end an open paragraph.
const CLOSES_P = new Set([
  ...HEADINGS,
  ...words(`address article aside blockquote dd details div dl dt figcaption figure footer header hr
    li main nav ol p pre section summary table ul`),
])
const TABLE_SECTIONS = new Set(['thead', 'tbody', 'tfoot'])
const TABLE_CONTEXT = new Set(['table', 'colgroup', 'tr', ...TABLE_SECTIONS])
const TABLE_PARTS = new Set(['caption', 'colgroup', 'col', 'tr', 'td', 'th', ...TABLE_SECTIONS])
// Elements the parser does not look past when it closes something implicitly.
const SCOPE_LIMIT = new Set(['table', 'td', 'th', 'caption', 'foreignObject'])
// Browsers flatten very deep trees. Nothing is opened beyond this depth.
const MAX_DEPTH = 100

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
// Attributes of SVG_ATTRS that take a paint or a reference, and so may hold url().
const SVG_CSS_ATTRS = new Set(
  words(`fill stroke color stop-color flood-color clip-path mask filter marker-start marker-mid
    marker-end`),
)
// Classes the player, the stage and the editor look up. A block that carried one
// would be counted as a slide, or be styled like a part of the page.
const RESERVED_CLASS = /^(?:verso-|layout-|is-current$)|[{}]/i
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
    .replace(/"/g, '&quot;')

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

// ------------------------------------------------------------------- writer

interface Open {
  name: string
  svg: boolean
}

/** Writes balanced markup that a browser parses into exactly the same tree. */
class Writer {
  out = ''
  private stack: Open[] = []

  get depth(): number {
    return this.stack.length
  }

  private get parent(): Open | undefined {
    return this.stack[this.stack.length - 1]
  }

  /** Whether children of the current element are SVG rather than HTML. */
  get inSvg(): boolean {
    return this.parent?.svg === true && this.parent.name !== 'foreignObject'
  }

  closeTo(depth: number): void {
    while (this.stack.length > depth) this.out += `</${this.stack.pop()?.name}>`
  }

  /** Innermost open element that matches, not looking past a scope limit. */
  private find(
    match: (name: string) => boolean,
    limits: ReadonlySet<string> = SCOPE_LIMIT,
  ): number {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const { name, svg } = this.stack[i] as Open
      if (!svg && match(name)) return i
      if (limits.has(name)) return -1
    }
    return -1
  }

  private push(name: string, svg: boolean, attrs: string): void {
    this.out += `<${name}${attrs}>`
    this.stack.push({ name, svg })
  }

  text(value: string): void {
    // Loose text in a table would be moved in front of it.
    const { parent } = this
    if (parent && !parent.svg && TABLE_CONTEXT.has(parent.name) && /\S/.test(value)) return
    this.out += escapeText(value)
  }

  openSvg(name: string, attrs: string, selfClosing: boolean): void {
    const { parent } = this
    if (this.stack.length >= MAX_DEPTH) return
    // Both hold plain text. The browser parses their content as HTML.
    if (parent?.svg && (parent.name === 'title' || parent.name === 'desc')) return
    if (parent && !parent.svg && TABLE_CONTEXT.has(parent.name)) return
    if (selfClosing) this.out += `<${name}${attrs}/>`
    else this.push(name, true, attrs)
  }

  openHtml(name: string, attrs: string): void {
    if (this.stack.length >= MAX_DEPTH) return
    if (TABLE_PARTS.has(name)) {
      if (!this.enterTable(name)) return
    } else if (this.parent && !this.parent.svg && TABLE_CONTEXT.has(this.parent.name)) return

    if (name === 'a' && this.find((n) => n === 'a') >= 0) return
    if (name === 'li' && !this.enterItem(['li'], ['ul', 'ol'])) return
    if ((name === 'dt' || name === 'dd') && !this.enterItem(['dt', 'dd'], ['dl'])) return
    if (CLOSES_P.has(name)) {
      const p = this.find((n) => n === 'p')
      if (p >= 0) this.closeTo(p)
    }
    if (HEADINGS.has(name) && HEADINGS.has(this.parent?.name ?? '')) this.closeTo(this.depth - 1)
    if (VOID_TAGS.has(name)) this.out += `<${name}${attrs}>`
    else this.push(name, false, attrs)
  }

  /** Close the item before this one. False when there is no list to be in. */
  private enterItem(items: string[], lists: string[]): boolean {
    const at = this.find((n) => items.includes(n) || lists.includes(n))
    if (at < 0) return false
    if (items.includes(this.stack[at]?.name ?? '')) this.closeTo(at)
    return true
  }

  /** Make the right part of the table current. False outside of a table. */
  private enterTable(name: string): boolean {
    const table = this.find((n) => n === 'table', new Set(['table', 'foreignObject']))
    if (table < 0) return false
    /** Return to the open element among `parents`, or open the one implied. */
    const enter = (parents: ReadonlySet<string>, implied: () => void): void => {
      const at = this.stack.findIndex((o, i) => i > table && parents.has(o.name))
      this.closeTo(at < 0 ? table + 1 : at + 1)
      if (at < 0) implied()
    }
    const enterSection = () => enter(TABLE_SECTIONS, () => this.push('tbody', false, ''))
    if (name === 'col') {
      enter(new Set(['colgroup']), () => this.push('colgroup', false, ''))
    } else if (name === 'tr') enterSection()
    else if (name === 'td' || name === 'th') {
      enter(new Set(['tr']), () => {
        enterSection()
        this.push('tr', false, '')
      })
    } else this.closeTo(table + 1)
    return true
  }

  close(name: string): void {
    const inTable = name === 'table' || TABLE_PARTS.has(name)
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const open = this.stack[i] as Open
      if (open.name.toLowerCase() === name) {
        this.closeTo(i)
        return
      }
      const isLimit = inTable
        ? open.name === 'table' || open.name === 'foreignObject'
        : SCOPE_LIMIT.has(open.name)
      if (isLimit) return
    }
  }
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
        const css = sanitizeStyle(value, ref)
        if (css) out += attribute('style', css)
        continue
      }
      if (name === 'class') {
        const kept = words(value).filter((c) => c && !RESERVED_CLASS.test(c))
        if (kept.length) out += attribute('class', kept.join(' '))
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
        if (!canonical) continue
        // Everything else is geometry and keywords, never a reference.
        const plain = /\\|url\s*\(/i.test(value) ? null : value
        const safe = SVG_CSS_ATTRS.has(canonical) ? sanitizeCssValue(value, ref) : plain
        if (safe !== null) out += attribute(canonical, safe)
        continue
      }
      if (HTML_ATTRS.has(name)) out += attribute(name, value)
    }
    return out
  }

  let styles = ''
  const writer = new Writer()
  for (const t of tokens) {
    if (t.kind === 'style') {
      // Hoisted in front of the markup: inside <svg> the parser would not
      // treat its content as raw text.
      if (idPrefix) styles += scopeCss(t.css, idPrefix)
      continue
    }
    if (svgOnly && writer.depth === 0 && !(t.kind === 'open' && t.name === 'svg')) continue
    if (t.kind === 'text') writer.text(t.value)
    else if (t.kind === 'close') writer.close(t.name)
    // An <svg> opens SVG context, so its own attributes follow SVG rules.
    else if (writer.inSvg || t.name === 'svg') {
      const name = SVG_TAGS.get(t.name)
      if (name) writer.openSvg(name, renderAttrs(name, t.attrs, true), t.selfClosing)
    } else if (HTML_TAGS.has(t.name)) {
      writer.openHtml(t.name, renderAttrs(t.name, t.attrs, false))
    }
  }
  writer.closeTo(0)
  return (styles ? `<style>${styles}</style>` : '') + writer.out
}

/** Sanitize an HTML fragment. The result has balanced tags. */
export const sanitizeHtml = (source: string, options: SanitizeOptions = {}): string =>
  sanitize(source, false, options)

/** Sanitize SVG markup. Anything outside an <svg> element is removed. */
export const sanitizeSvg = (source: string, options: SanitizeOptions = {}): string =>
  sanitize(source, true, options)
