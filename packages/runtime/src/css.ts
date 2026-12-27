import { safeCssColor } from '@starside-io/verso-core'
import { safeUrl } from './url.js'

// CSS half of the sanitizer. Source text is tokenized the way the CSS Syntax
// specification does it, parsed into a tree, checked against allowlists, and
// written out again from the decoded tokens. No piece of the input is copied
// through, so there is no spelling (escapes, form feeds, comments, unclosed
// strings) that means one thing here and another in the browser.

type Token =
  | { t: 'ident' | 'func' | 'at' | 'hash' | 'string' | 'url' | 'num' | 'var'; v: string }
  /** Whitespace, one code point of punctuation, or something unusable. */
  | { t: 'ws' | 'bad'; v: '' }
  | { t: 'delim'; v: string }

type Leaf = Token
interface Block {
  t: 'block'
  /** Function name for "name(", otherwise the opening bracket. */
  name: string
  open: '(' | '[' | '{'
  func: boolean
  nodes: Node[]
}
type Node = Leaf | Block

/** Maps an id to the name it has in the output. */
export type RefMap = (id: string) => string

const VARIABLE = /\{\{\s*[a-zA-Z_][\w-]*\s*\}\}/y
const NUMBER = /[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?/iy
const NAME_CHAR = /[\w\-\u0080-\uffff]/
const HEX_ESCAPE = /\\([0-9a-f]{1,6})\s?/iy
// More nesting than any real stylesheet. Deeper input is dropped.
const MAX_DEPTH = 32

const BAD: Token = { t: 'bad', v: '' }
const WS: Token = { t: 'ws', v: '' }

const tokenize = (input: string, variables: boolean): Token[] => {
  const s = input
    .replace(/\r\n?|\f/g, '\n')
    .replace(/\0/g, '\ufffd')
    .replace(/<!\[CDATA\[|\]\]>|<!--|-->/g, ' ')
  const tokens: Token[] = []
  let i = 0

  const escapeAt = (at: number): boolean =>
    s[at] === '\\' && at + 1 < s.length && s[at + 1] !== '\n'
  const readEscape = (): string => {
    HEX_ESCAPE.lastIndex = i
    const hex = HEX_ESCAPE.exec(s)
    if (hex) {
      i = HEX_ESCAPE.lastIndex
      const code = Number.parseInt(hex[1] as string, 16)
      const valid = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      return valid ? String.fromCodePoint(code) : '\ufffd'
    }
    const ch = String.fromCodePoint(s.codePointAt(i + 1) as number)
    i += 1 + ch.length
    return ch
  }
  const nameAt = (at: number): boolean => NAME_CHAR.test(s[at] ?? '') || escapeAt(at)
  const identAt = (at: number): boolean => {
    const from = s[at] === '-' ? at + 1 : at
    if (s[at] === '-' && s[from] === '-') return true
    return (nameAt(from) && !/[\d-]/.test(s[from] as string)) || escapeAt(from)
  }
  const readName = (): string => {
    let out = ''
    while (i < s.length) {
      if (NAME_CHAR.test(s[i] as string)) out += s[i++]
      else if (escapeAt(i)) out += readEscape()
      else break
    }
    return out
  }
  const readString = (): Token => {
    const quote = s[i++]
    let out = ''
    while (i < s.length) {
      const c = s[i] as string
      if (c === quote) {
        i++
        return { t: 'string', v: out }
      }
      if (c === '\n') return BAD
      if (c === '\\') {
        if (s[i + 1] === '\n') i += 2
        else if (i + 1 >= s.length) return BAD
        else out += readEscape()
        continue
      }
      out += c
      i++
    }
    return BAD
  }
  const readUrl = (): Token => {
    let out = ''
    while (/\s/.test(s[i] ?? '')) i++
    let ended = false
    let ok = true
    while (i < s.length && s[i] !== ')') {
      const c = s[i] as string
      if (/\s/.test(c)) ended = true
      else if (ended || /["'(]/.test(c)) ok = false
      if (escapeAt(i)) {
        out += readEscape()
        continue
      }
      if (c === '\\') ok = false
      if (!ended) out += c
      i++
    }
    if (i >= s.length) return BAD
    i++
    return ok ? { t: 'url', v: out } : BAD
  }

  while (i < s.length) {
    const c = s[i] as string
    if (/\s/.test(c)) {
      while (/\s/.test(s[i] ?? '')) i++
      tokens.push(WS)
      continue
    }
    if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2)
      i = end < 0 ? s.length : end + 2
      tokens.push(WS)
      continue
    }
    if (c === '{') {
      VARIABLE.lastIndex = i
      const m = VARIABLE.exec(s)
      if (m) {
        i += m[0].length
        tokens.push(variables ? { t: 'var', v: m[0] } : WS)
        continue
      }
    }
    if (c === '"' || c === "'") {
      tokens.push(readString())
      continue
    }
    NUMBER.lastIndex = i
    const number = NUMBER.exec(s)
    if (number) {
      i += number[0].length
      let unit = ''
      if (s[i] === '%') {
        unit = '%'
        i++
      } else if (identAt(i)) {
        // Escaped so that a unit such as "e3" cannot read as an exponent.
        unit = name(readName())
        if (/^e[\d-]/i.test(unit)) unit = `\\65 ${unit.slice(1)}`
      }
      tokens.push({ t: 'num', v: number[0] + unit })
      continue
    }
    if (c === '#' && nameAt(i + 1)) {
      i++
      tokens.push({ t: 'hash', v: readName() })
      continue
    }
    if (c === '@' && identAt(i + 1)) {
      i++
      tokens.push({ t: 'at', v: readName() })
      continue
    }
    if (identAt(i)) {
      const v = readName()
      if (s[i] !== '(') {
        tokens.push({ t: 'ident', v })
        continue
      }
      i++
      if (v.toLowerCase() === 'url') {
        let j = i
        while (/\s/.test(s[j] ?? '')) j++
        if (s[j] !== '"' && s[j] !== "'") {
          tokens.push(readUrl())
          continue
        }
      }
      tokens.push({ t: 'func', v })
      continue
    }
    tokens.push(c === '\\' ? BAD : { t: 'delim', v: c })
    i++
  }
  return tokens
}

const CLOSER: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

/**
 * Build the tree. A bracket block runs to its own closer, whatever other
 * closers come before it. Round and square brackets that never close make the
 * text around them unusable; braces close at the end of input.
 */
const parse = (tokens: readonly Token[]): Node[] => {
  let i = 0
  const read = (closer: string | null, depth: number): { nodes: Node[]; closed: boolean } => {
    const nodes: Node[] = []
    while (i < tokens.length) {
      const token = tokens[i++] as Token
      const open = token.t === 'func' ? '(' : token.t === 'delim' ? token.v : ''
      if (token.t === 'delim' && token.v === closer) return { nodes, closed: true }
      if (open in CLOSER) {
        const inner = read(CLOSER[open] as string, depth + 1)
        const usable = depth < MAX_DEPTH && (inner.closed || open === '{')
        nodes.push(
          usable
            ? {
                t: 'block',
                name: token.t === 'func' ? token.v : open,
                open: open as Block['open'],
                func: token.t === 'func',
                nodes: inner.nodes,
              }
            : BAD,
        )
        continue
      }
      nodes.push(token.t === 'delim' && /[)\]}]/.test(token.v) ? BAD : token)
    }
    return { nodes, closed: closer === null }
  }
  return read(null, 0).nodes
}

// ------------------------------------------------------------------ writing

const hexEscape = (ch: string): string => `\\${(ch.codePointAt(0) as number).toString(16)} `

const nameChars = (v: string): string => v.replace(/[^\w\-\u0080-\uffff]/g, hexEscape)

/** An identifier that reads back as the same identifier. */
const name = (v: string): string => {
  const lead = /^-?\d|^-$/.exec(v)?.[0]
  if (!lead) return nameChars(v)
  return lead.slice(0, -1) + hexEscape(lead.slice(-1)) + nameChars(v.slice(lead.length))
}

/**
 * A quoted string. Angle brackets are escaped because the text may sit in a
 * <style> element, braces because the variable pass looks for them.
 */
const quote = (v: string): string =>
  `"${v
    .split(/(\{\{\s*[a-zA-Z_][\w-]*\s*\}\})/)
    .map((part, i) =>
      // biome-ignore lint/suspicious/noControlCharactersInRegex: they must be escaped
      i % 2 ? part : part.replace(/["\\<>{}\u0000-\u001f\u007f]/g, hexEscape),
    )
    .join('')}"`

const isWs = (n: Node | undefined): boolean => n?.t === 'ws'
const isDelim = (n: Node | undefined, v: string): boolean => n?.t === 'delim' && n.v === v

const trim = (nodes: readonly Node[]): Node[] => {
  let from = 0
  let to = nodes.length
  while (from < to && isWs(nodes[from])) from++
  while (to > from && isWs(nodes[to - 1])) to--
  return nodes.slice(from, to)
}

const split = (nodes: readonly Node[], delim: string): Node[][] => {
  const out: Node[][] = [[]]
  for (const n of nodes) {
    if (isDelim(n, delim)) out.push([])
    else (out[out.length - 1] as Node[]).push(n)
  }
  return out
}

/** What each context lets through. Returning null drops the whole construct. */
interface Policy {
  leaf: (token: Leaf, next: Node | undefined) => string | null
  block: (block: Block) => boolean
  /** Special handling for a block. Undefined means: write it normally. */
  special?: (block: Block) => string | null | undefined
}

const write = (nodes: readonly Node[], policy: Policy): string | null => {
  let out = ''
  for (const [i, n] of nodes.entries()) {
    if (n.t === 'ws') {
      out += ' '
      continue
    }
    if (n.t !== 'block') {
      const text = policy.leaf(n, nodes[i + 1])
      if (text === null) return null
      out += text
      continue
    }
    // "{{x}}(" could become a function once the variable is filled in.
    if (!n.func && nodes[i - 1]?.t === 'var') return null
    const special = policy.special?.(n)
    if (special === null) return null
    if (special !== undefined) {
      out += special
      continue
    }
    if (!policy.block(n)) return null
    const inner = write(n.nodes, policy)
    if (inner === null) return null
    out += `${n.func ? name(n.name) : ''}${n.open}${inner}${CLOSER[n.open]}`
  }
  return out
}

// ------------------------------------------------------------------- values

const words = (s: string): string[] => s.trim().split(/\s+/)

// Every function a value may call. None of them loads anything. url() is
// handled apart, and image-set(), src(), cross-fade() and element() stay out.
const VALUE_FUNCTIONS = new Set(
  words(`rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix light-dark var env
    calc min max clamp round mod rem sin cos tan asin acos atan atan2 pow sqrt hypot log exp abs sign
    linear-gradient radial-gradient conic-gradient repeating-linear-gradient
    repeating-radial-gradient repeating-conic-gradient
    translate translatex translatey translatez translate3d scale scalex scaley scalez scale3d rotate
    rotatex rotatey rotatez rotate3d skew skewx skewy matrix matrix3d perspective
    blur brightness contrast drop-shadow grayscale hue-rotate invert opacity saturate sepia
    polygon circle ellipse inset path rect xywh shape ray
    repeat minmax fit-content cubic-bezier steps linear counter counters symbols
    stylistic styleset character-variant swash ornaments annotation format`),
)

const urlValue = (target: string, ref: RefMap): string | null => {
  const url = target.trim()
  if (/^#[\w:.-]+$/.test(url)) return `url(#${nameChars(ref(url.slice(1)))})`
  const safe = safeUrl(url, 'image')
  return safe ? `url(${quote(safe)})` : null
}

const valuePolicy = (ref: RefMap): Policy => ({
  leaf: (n) => {
    switch (n.t) {
      case 'ident':
        return name(n.v)
      case 'hash':
        return `#${nameChars(n.v)}`
      case 'string':
        return quote(n.v)
      case 'url':
        return urlValue(n.v, ref)
      case 'num':
      case 'var':
        return n.v
      case 'delim':
        return /^[-+*/,.%!]$/.test(n.v) ? n.v : null
      default:
        return null
    }
  },
  block: (b) =>
    b.func ? VALUE_FUNCTIONS.has(b.name.toLowerCase()) : b.open === '(' || b.open === '[',
  special: (b) => {
    if (!b.func || b.name.toLowerCase() !== 'url') return undefined
    const [target, ...rest] = trim(b.nodes)
    return target?.t === 'string' && rest.length === 0 ? urlValue(target.v, ref) : null
  },
})

const writeValue = (nodes: readonly Node[], ref: RefMap): string | null =>
  write(trim(nodes), valuePolicy(ref)) || null

// "fixed" is laid out against the page once a deck is printed or exported to
// PDF, where the stage has no transform. It has to be a literal, or it could
// arrive through var().
const POSITION = /^(?:static|relative|absolute|sticky)(?:\s*!\s*important)?$/i
const DENIED_PROPERTIES = /^(?:behavior|-moz-binding)$/i

type Rename = (property: string, value: readonly Node[]) => readonly Node[]

const declaration = (nodes: readonly Node[], ref: RefMap, rename?: Rename): string | null => {
  const [property, ...rest] = trim(nodes)
  const [colon, ...value] = trim(rest)
  if (property?.t !== 'ident' || !isDelim(colon, ':')) return null
  if (!/^-{0,2}[a-z_][\w-]*$/i.test(property.v) || DENIED_PROPERTIES.test(property.v)) return null
  const text = writeValue(rename ? rename(property.v, value) : value, ref)
  if (!text) return null
  if (/^position$/i.test(property.v) && !POSITION.test(text)) return null
  return `${property.v}:${text}`
}

const declarations = (nodes: readonly Node[], ref: RefMap, rename?: Rename): string => {
  const out: string[] = []
  let current: Node[] = []
  const flush = () => {
    const text = declaration(current, ref, rename)
    if (text) out.push(text)
    current = []
  }
  for (const n of nodes) {
    if (isDelim(n, ';')) flush()
    // A nested rule. Not supported: it goes, together with its selector.
    else if (n.t === 'block' && n.open === '{') current = []
    else current.push(n)
  }
  flush()
  return out.join(';')
}

/** Sanitize the value of a style attribute. {{variables}} stay in place. */
export const sanitizeStyle = (css: string, ref: RefMap): string =>
  declarations(parse(tokenize(css, true)), ref)

/** Sanitize a single value, such as the `fill` of an SVG shape. */
export const sanitizeCssValue = (css: string, ref: RefMap): string | null =>
  writeValue(parse(tokenize(css, true)), ref)

/**
 * A deck variable about to be placed inside a style value that was checked
 * without it. Only plain keywords, numbers, colors and lists of them pass.
 */
export const variableInCss = (value: string): string => safeCssColor(value) ?? ''

// -------------------------------------------------------------- stylesheets

const SELECTOR_FUNCTIONS = new Set(
  words('is where not has nth-child nth-last-child nth-of-type nth-last-of-type lang dir'),
)

const selectorPolicy = (scope: string): Policy => ({
  leaf: (n) => {
    switch (n.t) {
      case 'ident':
        return name(n.v)
      case 'hash':
        return `#${scope}-${nameChars(n.v)}`
      case 'string':
        return quote(n.v)
      case 'num':
        return n.v
      case 'delim':
        return /^[.:*>+~,=^$-]$/.test(n.v) ? n.v : null
      default:
        return null
    }
  },
  block: (b) => (b.func ? SELECTOR_FUNCTIONS.has(b.name.toLowerCase()) : b.open === '['),
})

const isCombinator = (n: Node | undefined): boolean => n?.t === 'delim' && /^[>+~]$/.test(n.v)

/** Number of nodes at the start that stand for the root of the block. */
const rootLength = (nodes: readonly Node[]): number => {
  const [a, b] = nodes
  if (a?.t === 'ident' && /^(?:html|body)$/i.test(a.v)) return 1
  if (isDelim(a, '&')) return 1
  if (isDelim(a, ':') && b?.t === 'ident' && /^(?:root|scope|host)$/i.test(b.v)) return 2
  return 0
}

const scopeSelector = (selector: readonly Node[], scope: string): string | null => {
  let rest = trim(selector)
  if (rest.length === 0 || isDelim(rest[0], '+') || isDelim(rest[0], '~')) return null
  let length = rootLength(rest)
  const rooted = length > 0
  // Collapse "html body .x" to a single root.
  while (length > 0) {
    rest = rest.slice(length)
    length = isWs(rest[0]) ? rootLength(trim(rest)) : 0
    if (length > 0) rest = trim(rest)
  }
  if (rooted) {
    // "&body" would merge into the class name.
    if (rest[0] && !isWs(rest[0]) && !/^(?:hash|delim|block)$/.test(rest[0].t)) return null
    // ":root + .x" would reach the siblings of the block.
    const end = rest.findIndex((n) => isWs(n) || isCombinator(n))
    const next = end < 0 ? undefined : trim(rest.slice(end))[0]
    if (isDelim(next, '+') || isDelim(next, '~')) return null
  }
  const text = write(rest, selectorPolicy(scope))
  if (text === null) return null
  return `.${scope}${rooted ? '' : ' '}${text}`
}

const QUERY_FUNCTIONS = new Set(['calc', 'min', 'max', 'clamp', 'style'])
const QUERY_POLICY: Policy = {
  leaf: (n, next) => {
    if (n.t === 'ident') return name(n.v)
    if (n.t === 'num') return n.v
    if (n.t !== 'delim' || !/^[-+*/,:.<>=]$/.test(n.v)) return null
    // Never "</" or "<!": this ends up in a <style> element.
    if (n.v !== '<' || isWs(next) || isDelim(next, '=')) return n.v
    return next && next.t !== 'delim' ? '< ' : null
  },
  block: (b) => b.open === '(' && (!b.func || QUERY_FUNCTIONS.has(b.name.toLowerCase())),
}

/** Calls `each` for every rule. Statements such as "@import x;" are skipped. */
const eachRule = (
  nodes: readonly Node[],
  each: (prelude: Node[], body: readonly Node[]) => string,
): string => {
  let out = ''
  let prelude: Node[] = []
  for (const n of nodes) {
    if (n.t === 'block' && n.open === '{') {
      out += each(trim(prelude), n.nodes)
      prelude = []
    } else if (isDelim(n, ';')) prelude = []
    else prelude.push(n)
  }
  return out
}

const keyframeName = (prelude: readonly Node[]): string | null => {
  const [at, ...rest] = prelude
  if (at?.t !== 'at' || !/^(?:-webkit-)?keyframes$/i.test(at.v)) return null
  const [id, ...more] = trim(rest)
  return id?.t === 'ident' && more.length === 0 ? id.v : null
}

/**
 * Prefix every selector in `css` with `.scope` so it only reaches the block
 * that carries the class. Keeps @media, @container and @keyframes (keyframe
 * names are prefixed too) and drops every other at-rule and nested rules.
 */
export const scopeCss = (css: string, scope: string): string => {
  const sheet = parse(tokenize(css, false))
  const ref: RefMap = (id) => `${scope}-${id}`
  const frames = new Set<string>()
  eachRule(sheet, (prelude) => {
    const id = keyframeName(prelude)
    if (id) frames.add(id)
    return ''
  })
  const rename: Rename = (property, value) =>
    /^(-webkit-)?animation(-name)?$/i.test(property)
      ? value.map((n) => (n.t === 'ident' && frames.has(n.v) ? { ...n, v: ref(n.v) } : n))
      : value

  const rule = (prelude: Node[], body: readonly Node[]): string => {
    const [at, ...params] = prelude
    if (at?.t !== 'at') {
      const selectors = split(prelude, ',')
        .map((s) => scopeSelector(s, scope))
        .filter((s): s is string => s !== null)
      const decls = declarations(body, ref, rename)
      return selectors.length && decls ? `${selectors.join(',')}{${decls}}` : ''
    }
    const kind = at.v.toLowerCase()
    if (kind === 'media' || kind === 'container') {
      const query = write(trim(params), QUERY_POLICY)
      const inner = query ? eachRule(body, rule) : ''
      return inner ? `@${kind} ${query}{${inner}}` : ''
    }
    const frame = keyframeName(prelude)
    if (!frame || !frames.has(frame)) return ''
    const steps = eachRule(body, (step, decls) => {
      const at = write(step, QUERY_POLICY) ?? ''
      return /^(?:from|to|[\d.]+%)(?: ?, ?(?:from|to|[\d.]+%))*$/i.test(at)
        ? `${at}{${declarations(decls, ref)}}`
        : ''
    })
    return `@${kind} ${name(ref(frame))}{${steps}}`
  }

  return eachRule(sheet, rule)
}
