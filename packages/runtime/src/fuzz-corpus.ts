// Seeded generator of hostile markup and CSS. Used by sanitize-fuzz.test.ts and
// by packages/build/scripts/fuzz-browser.ts. Not part of the published API.

/** mulberry32: small, fast and the same everywhere for a given seed. */
export const random = (seed: number): (() => number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const HIT = 'globalThis.versoHit&&versoHit(1)'
const words = (s: string): string[] => s.trim().split(/\s+/)

// Weighted towards elements the parser closes, moves or reads in another mode.
const TAGS =
  words(`div p a b i em span ul ol li dl dt dd table table caption colgroup col thead tbody
  tfoot tr td th h1 h2 h3 section article details summary blockquote pre hr br img figure
  svg svg g path rect text tspan title desc foreignObject foreignobject use image defs marker filter
  animate set script style math mi mtext mglyph annotation-xml malignmark noscript template
  textarea select option iframe object embed form button input nobr font center frameset body html
  head plaintext xmp noembed noframes ruby rt rp picture video dialog marquee base link meta image`)

const URLS = [
  'x',
  '#a',
  '3',
  'https://canary.test/a.png',
  '//canary.test/b',
  `javascript:${HIT}`,
  `JaVaScRiPt:${HIT}`,
  `java\tscript:${HIT}`,
  `java&#10;script&colon;${HIT}`,
  `&#x6A;avascript:${HIT}`,
  `\u0001javascript:${HIT}`,
  `data:text/html,<script>${HIT}</script>`,
  'data:image/svg+xml,<svg onload=1>',
  'data:image/png;base64,AA==',
  'vbscript:x',
  '{{v}}',
]

const CSS_ATOMS = [
  ...words(`{ } { } ( ) [ ] ; ; : : , " ' \\ /* */ <!-- --> < > + ~ > * & | ! = # . @ % / - --`),
  ' ',
  '\n',
  '\f',
  '\r',
  '\t',
  '\0',
  '\\\n',
  '\\7d ',
  '\\7b ',
  '\\22 ',
  '\\0',
  '\\d800 ',
  '</style>',
  `</style><img src=x onerror=${HIT}>`,
  '<![CDATA[',
  ']]>',
  '{{v}}',
  'body',
  'html',
  ':root',
  ':scope',
  ':host',
  '.after',
  '#a',
  '*',
  '+ .after',
  '~ *',
  ':is(',
  ':has(',
  '::before',
  '[a="',
  '@media ',
  '@media (width<1px)',
  '@container ',
  '@import ',
  '@import url(https://canary.test/i.css);',
  '@\\69mport "https://canary.test/j.css";',
  '@font-face{font-family:f;src:url(https://canary.test/f.woff)}',
  '@keyframes k{from{opacity:0}to{opacity:1}}',
  '@layer x',
  '@supports (display:grid)',
  '@namespace ',
  '@property --x',
  'color:red',
  'gap:0',
  'position:fixed',
  'position:var(--p)',
  '--p:fixed',
  'pos\\69tion:f\\69xed',
  'inset:0',
  'z-index:9999',
  'outline:9px solid red',
  'content:"x"',
  'width:calc(1px + 2px)',
  'width:expression(1)',
  'background:url(https://canary.test/c.png)',
  'background:u\\72l(https://canary.test/d.png)',
  `background:url("javascript:${HIT}")`,
  'background:image-set("https://canary.test/e.png" 1x)',
  'fill:url(#a)',
  'animation:k 1s',
  'body{outline:9px solid red}',
  '}body{outline:9px solid red}',
  '.b{color:red}',
]

const TEXTS = [
  'text',
  ' ',
  '\n',
  '&',
  '&lt;',
  '&amp;lt;',
  '&#0;',
  '<',
  '>',
  '"',
  "'",
  '`',
  '=',
  '{{v}}',
  '\0',
  '\u2028',
  '<!--',
  '-->',
  '--!>',
  '<!-->',
  '<!--->',
  '<![CDATA[',
  ']]>',
  '<!doctype html>',
  '<?x',
  '</',
  '</ x>',
  '</>',
  '<{',
  `<img src=x onerror=${HIT}>`,
  `<svg onload=${HIT}>`,
  `<script>${HIT}</script>`,
  `<a title="</title><img src=x onerror=${HIT}>">`,
  `<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=x onerror=${HIT}&gt;">`,
  '<svg></p><style><a id="</style>',
  '<table><div><table></table></div></table>',
  '<ul><li><div><li></li></div></li></ul>',
  '<svg><desc><a href="https://canary.test/leak"/></desc></svg>',
]

export interface Corpus {
  html: () => string
  css: () => string
  /** One pick out of a list. */
  pick: <T>(list: readonly T[]) => T
}

export const corpus = (seed: number): Corpus => {
  const next = random(seed)
  const int = (n: number): number => Math.floor(next() * n)
  const pick = <T>(list: readonly T[]): T => list[int(list.length)] as T
  const many = (max: number, part: () => string): string =>
    Array.from({ length: 1 + int(max) }, part).join('')

  const css = (): string => many(14, () => pick(CSS_ATOMS))

  const attribute = (): string => {
    const gap = pick([' ', ' ', ' ', '/', '\n', '\f', ''])
    const quoteChar = pick(['"', '"', "'", ''])
    const put = (name: string, value: string) =>
      `${gap}${name}${pick(['=', '=', ' = ', ''])}${quoteChar}${value}${quoteChar}`
    switch (int(6)) {
      case 0:
        return put(pick(words('onload onerror OnClick onfocus onbegin on\0error')), HIT)
      case 1:
        return put(
          pick(words('href src xlink:href srcdoc action formaction data ping background poster')),
          pick(URLS),
        )
      case 2:
        return put('style', css())
      case 3:
        return put(pick(words('fill filter mask clip-path marker-end stroke')), pick(URLS))
      case 4:
        return put(
          pick(words('id class name title')),
          pick([...TEXTS, 'a', 'after', 'verso-slide']),
        )
      default:
        return put(
          pick(words('attributeName values to target rel is slot encoding type')),
          pick([...URLS, 'href', 'text/html', '_top']),
        )
    }
  }

  const tag = (): string => {
    const name = next() < 0.1 ? pick(TAGS).toUpperCase() : pick(TAGS)
    if (next() < 0.4) return `</${name}${pick(['>', '>', '>', ' >', '/>', ''])}`
    return `<${name}${next() < 0.4 ? many(3, attribute) : ''}${pick(['>', '>', '>', '>', '/>', ' ', ''])}`
  }

  const html = (): string =>
    many(24, () => {
      const r = next()
      if (r < 0.72) return tag()
      if (r < 0.95) return pick(TEXTS)
      return `<style>${css()}</style>`
    })

  return { html, css, pick }
}
