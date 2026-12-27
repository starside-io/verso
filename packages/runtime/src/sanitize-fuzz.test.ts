import { type DefaultTreeAdapterTypes as P5, parseFragment } from 'parse5'
import { describe, expect, it } from 'vitest'
import { scopeCss } from './css.js'
import { corpus } from './fuzz-corpus.js'
import { sanitizeHtml, sanitizeSvg } from './sanitize.js'

// Deterministic: the same seed gives the same inputs. Override with FUZZ_SEED
// and FUZZ_RUNS to search further. packages/build/scripts/fuzz-browser.ts does
// the same against Chromium.
const SEED = Number(process.env.FUZZ_SEED ?? 1)
const RUNS = Number(process.env.FUZZ_RUNS ?? 6000)

const isElement = (n: P5.Node): n is P5.Element => 'tagName' in n
const elementsIn = (n: P5.ParentNode): P5.Element[] =>
  n.childNodes.filter(isElement).flatMap((e) => [e, ...elementsIn(e)])

const FORBIDDEN =
  /^(?:script|iframe|object|embed|frame|link|meta|base|form|input|button|template|noscript|math|animate|set)$/

/** The nesting a string of balanced tags spells out, as "depth:name". */
const written = (markup: string): string[] => {
  const VOID = /^(?:br|col|hr|img|wbr)$/
  const out: string[] = []
  let depth = 0
  for (const [, close, name, rest] of markup.matchAll(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g)) {
    if (close) depth--
    else {
      out.push(`${depth}:${(name as string).toLowerCase()}`)
      if (!VOID.test(name as string) && !rest?.endsWith('/')) depth++
    }
  }
  return out
}
const parsed = (n: P5.ParentNode, depth = 0): string[] =>
  n.childNodes
    .filter(isElement)
    .flatMap((e) => [`${depth}:${e.tagName.toLowerCase()}`, ...parsed(e, depth + 1)])

/** Parse the output where a layout would put it, and check what came out. */
const check = (markup: string): void => {
  const fragment = parseFragment(`<ol><li><div>${markup}</div><i></i></li></ol>`)
  const [li] = elementsIn(fragment).filter((e) => e.tagName === 'li') as [P5.Element]
  expect(li.childNodes.map((n) => n.nodeName)).toEqual(['div', 'i'])
  expect(fragment.childNodes).toHaveLength(1)

  const block = li.childNodes[0] as P5.Element
  expect(parsed(block)).toEqual(written(markup.replace(/<style>[^<]*<\/style>/, '<style></style>')))
  for (const e of elementsIn(block)) {
    expect(e.tagName).not.toMatch(FORBIDDEN)
    for (const { name, value } of e.attrs) {
      expect(name).not.toMatch(/^on|^(?:src(?:doc|set)|action|formaction|data|ping|background)$/)
      if (name === 'href' || name === 'src') {
        const { protocol } = new URL(value, 'https://deck.test/')
        const allowed =
          name === 'src' || e.tagName === 'image' ? 'https: http: data:' : 'https: http: mailto:'
        expect(allowed.split(' ')).toContain(protocol)
        expect(value).not.toMatch(/^data:(?!image\/)/i)
      }
      if (name === 'style') {
        expect(value).not.toMatch(
          /(?:^|;)position:(?:fixed|var)|expression\(|javascript:|image-set\(/i,
        )
      }
    }
  }
}

describe('sanitizer fuzzing', () => {
  it(`keeps ${RUNS} random fragments inside their block (seed ${SEED})`, () => {
    const { html } = corpus(SEED)
    for (let i = 0; i < RUNS; i++) {
      const source = html()
      for (const options of [{}, { idPrefix: 'vx' }]) {
        for (const sanitizer of [sanitizeHtml, sanitizeSvg]) {
          const out = sanitizer(source, options)
          try {
            check(out)
            // What it writes is already clean, so a second pass changes nothing.
            if (!options.idPrefix) expect(sanitizer(out, options)).toBe(out)
          } catch (err) {
            throw new Error(`input: ${JSON.stringify(source)}\noutput: ${JSON.stringify(out)}`, {
              cause: err,
            })
          }
        }
      }
    }
  })

  it(`keeps every selector of ${RUNS} random stylesheets scoped (seed ${SEED})`, () => {
    const { css } = corpus(SEED)
    for (let i = 0; i < RUNS; i++) {
      const source = css()
      const out = scopeCss(source, 'vx')
      const flat = out.replace(/"(?:[^"\\]|\\[\s\S])*"/g, '""')
      const context = `input: ${JSON.stringify(source)}\noutput: ${JSON.stringify(out)}`
      expect(flat, context).not.toMatch(/[\n\r\f]|<\/|<!|\/\*|\{\{|@(?!media|container|keyframes)/)
      expect(flat.split('{').length, context).toBe(flat.split('}').length)
      for (const [, prelude] of flat.matchAll(/(?:^|[{}])([^{}@]+)\{/g)) {
        for (const selector of (prelude as string)
          .replace(/\([^()]*\)|\[[^\]]*\]/g, '')
          .split(',')) {
          expect(selector, context).toMatch(/^(?:\.vx\b| ?(?:from|to|[\d.]+%)$)/)
        }
      }
    }
  })
})
