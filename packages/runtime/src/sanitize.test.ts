import { parseFragment } from 'parse5'
import { describe, expect, it } from 'vitest'
import { sanitizeHtml, sanitizeSvg, scopeCss } from './sanitize.js'

describe('sanitizeHtml, ordinary content', () => {
  it('keeps structure, classes, styles and entities', () => {
    const src =
      '<div class="grid" style="color:var(--color-primary);gap:1rem"><p>A &amp; B &rarr; C</p><br><img src="assets/a.png" alt="x"></div>'
    expect(sanitizeHtml(src)).toBe(src)
  })

  it('keeps tables', () => {
    const src = '<table><tbody><tr><td colspan="2">1</td></tr></tbody></table>'
    expect(sanitizeHtml(src)).toBe(src)
  })

  it('unwraps unknown tags and escapes stray angle brackets', () => {
    expect(sanitizeHtml('<blink>a < b</blink>')).toBe('a &lt; b')
  })

  it('balances tags so a block cannot close its wrapper', () => {
    expect(sanitizeHtml('</div></section><div><b>x')).toBe('<div><b>x</b></div>')
    expect(sanitizeHtml('<ul><li>a<li>b</ul>')).toBe('<ul><li>a</li><li>b</li></ul>')
  })

  it('adds rel and target to absolute links and replaces the author values', () => {
    expect(sanitizeHtml('<a href="https://x.io" target="_top" rel="opener">x</a>')).toBe(
      '<a href="https://x.io" target="_blank" rel="noopener noreferrer">x</a>',
    )
  })

  it('allows data images in src only', () => {
    expect(sanitizeHtml('<img src="data:image/png;base64,AA==">')).toContain('data:image/png')
    expect(sanitizeHtml('<img src="data:text/html,x">')).toBe('<img>')
    expect(sanitizeHtml('<a href="data:image/svg+xml,x">x</a>')).toBe('<a>x</a>')
  })

  it('prefixes ids and their references', () => {
    const out = sanitizeSvg(
      '<svg><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><rect fill="url(#g)"/><use xlink:href="#g"/></svg>',
      { idPrefix: 'p' },
    )
    expect(out).toContain('id="p-g"')
    expect(out).toContain('fill="url(#p-g)"')
    expect(out).toContain('href="#p-g"')
  })

  it('keeps {{variables}} in text and in style values', () => {
    const src = '<div style="width:{{pct}}%">{{name}}</div>'
    expect(sanitizeHtml(src)).toBe(src)
  })
})

describe('sanitizeHtml, hostile content', () => {
  it.each([
    '<script>alert(1)</script>',
    '<ScRiPt>alert(1)</sCrIpT>',
    '<script src=//evil.io/x.js></script >',
    '<script>alert(1)',
    '<script/x>alert(1)</script>',
    '<iframe src="https://evil.io">alert(1)</iframe>',
    '<object data="x">alert(1)</object>',
    '<style>alert(1)</style>',
    '<template><img src=x onerror=alert(1)></template>',
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>',
    '<textarea><img src=x onerror=alert(1)></textarea>',
    '<math><mi//xlink:href="data:x,<script>alert(1)</script>"></math>',
    '<!--><script>alert(1)</script>-->',
    '<!-- <script>alert(1)</script>',
    '<img src=x onerror=alert(1)',
  ])('removes %j and its content', (input) => {
    expect(sanitizeHtml(input)).not.toContain('alert(1)')
  })

  it.each(['embed', 'link', 'meta', 'base', 'form', 'input', 'button', 'frame', 'video', 'audio'])(
    'removes <%s>',
    (tag) => {
      expect(sanitizeHtml(`<${tag} src="x" href="x" action="x">`)).toBe('')
      expect(sanitizeHtml(`<${tag.toUpperCase()}\n>`)).toBe('')
    },
  )

  it.each([
    '<img src="x" onerror="alert(1)">',
    '<img src="x" OnErRoR=alert(1)>',
    '<img/src="x"/onerror=alert(1)>',
    '<img src="x"onerror="alert(1)">',
    '<img src="x" onerror\n=\n"alert(1)">',
    '<div onclick=alert(1) onmouseover=alert(1)>x</div>',
    '<svg onload=alert(1)>',
    '<svg><g onload="alert(1)"></g></svg>',
    '<p {{evil}} "onfocus=alert(1)>x</p>',
  ])('strips handlers from %j', (input) => {
    expect(sanitizeHtml(input)).not.toMatch(/alert|\son/i)
  })

  it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    ' javascript:alert(1)',
    'java\nscript:alert(1)',
    '&#106;avascript:alert(1)',
    '&#x6A;avascript:alert(1)',
    '&#106avascript:alert(1)',
    '&#0000106;avascript:alert(1)',
    'javascript&colon;alert(1)',
    'java&Tab;script:alert(1)',
    'java&NewLine;script:alert(1)',
    '&#1;javascript:alert(1)',
    'vbscript:x',
    'data:text/html,<script>alert(1)</script>',
    'data:text/html;base64,PHNjcmlwdD4=',
    'blob:https://x/1',
    '{{evil}}',
    'java{{evil}}',
  ])('drops the link target %j', (url) => {
    expect(sanitizeHtml(`<a href="${url}">x</a>`)).toBe('<a>x</a>')
    expect(sanitizeHtml(`<svg><a xlink:href="${url}">x</a></svg>`)).toBe('<svg><a>x</a></svg>')
    expect(sanitizeHtml(`<svg><use href="${url}"/></svg>`)).toBe('<svg><use/></svg>')
  })

  it('never lets an attribute value break out of its quotes', () => {
    const out = sanitizeHtml(`<p title='"><script>alert(1)</script>'>x</p>`)
    expect(out).toBe('<p title="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;">x</p>')
    expect(sanitizeHtml('<p title="&quot; onclick=alert(1) x=&quot;">x</p>')).toBe(
      '<p title="&quot; onclick=alert(1) x=&quot;">x</p>',
    )
  })

  it.each([
    'background:url(javascript:alert(1))',
    "background:url('java\\73 cript:alert(1)')",
    'background:u\\72l(javascript:alert(1))',
    'background:url(data:text/html,x)',
    'width:expression(alert(1))',
    'width:exp/**/ression(alert(1))',
    'width:\\65xpression(alert(1))',
    '-moz-binding:url(https://evil.io/x.xml#a)',
    'behavior:url(x.htc)',
    '@import "https://evil.io/x.css"',
    'background:url(https://ok.io/a.png',
  ])('drops the style declaration %j', (decl) => {
    expect(sanitizeHtml(`<p style="${decl}">x</p>`)).toBe('<p>x</p>')
  })

  it('keeps the good declarations next to a bad one', () => {
    expect(
      sanitizeHtml('<p style="color:red;width:expression(1);background:url(assets/a.png)">x</p>'),
    ).toBe('<p style="color:red;background:url(&quot;assets/a.png&quot;)">x</p>')
  })
})

describe('sanitizeSvg', () => {
  it('drops content outside the svg element', () => {
    expect(sanitizeSvg('<p>a</p><svg><path d="M0 0"/></svg>tail')).toBe(
      '<svg><path d="M0 0"/></svg>',
    )
    expect(sanitizeSvg('<rect/>')).toBe('')
  })

  it.each([
    '<svg><script>alert(1)</script></svg>',
    '<svg><g><SCRIPT href="data:,alert(1)"/></g></svg>',
    '<svg><style><img src=x onerror=alert(1)></style></svg>',
    '<svg><animate attributeName="href" values="javascript:alert(1)"/></svg>',
    '<svg><a><set attributeName="href" to="javascript:alert(1)"/></a></svg>',
    '<svg><image href="javascript:alert(1)"/></svg>',
    '<svg><foreignObject><script>alert(1)</script></foreignObject></svg>',
    '<svg><foreignObject><iframe src="javascript:alert(1)"></iframe></foreignObject></svg>',
    '<svg><foreignObject><img src=x onerror=alert(1)></foreignObject></svg>',
    '<svg><rect fill="url(javascript:alert(1))"/></svg>',
    '<svg></p><style><a id="</style><img src=1 onerror=alert(1)>"></svg>',
  ])('neutralises %j', (input) => {
    for (const out of [sanitizeSvg(input), sanitizeSvg(input, { idPrefix: 'p' })]) {
      expect(out).not.toMatch(/<script|<style|<iframe|<animate|<set|\sonerror=|javascript:/i)
    }
  })

  it('allows only same-document use references', () => {
    expect(sanitizeSvg('<svg><use href="https://evil.io/x.svg#a"/></svg>')).toBe(
      '<svg><use/></svg>',
    )
  })

  it('does not let html tags into svg context, except in foreignObject', () => {
    expect(sanitizeSvg('<svg><div>x</div></svg>')).toBe('<svg>x</svg>')
    expect(sanitizeSvg('<svg><foreignobject><div>x</div></foreignobject></svg>')).toBe(
      '<svg><foreignObject><div>x</div></foreignObject></svg>',
    )
  })

  it('hoists and scopes <style> when a prefix is given', () => {
    expect(
      sanitizeSvg('<svg><style><![CDATA[.a{fill:red}]]></style><path class="a"/></svg>', {
        idPrefix: 'p',
      }),
    ).toBe('<style>.p .a{fill:red}</style><svg><path class="a"/></svg>')
  })
})

describe('scopeCss', () => {
  const s = (css: string) => scopeCss(css, 'x')

  it.each([
    ['.a, .b > c { color: red; }', '.x .a,.x .b > c{color: red}'],
    ['.a:is(.b, .c){gap:0}', '.x .a:is(.b, .c){gap:0}'],
    [':root{gap:0}', '.x{gap:0}'],
    ['html body .a{gap:0}', '.x .a{gap:0}'],
    ['body.dark .a{gap:0}', '.x.dark .a{gap:0}'],
    ['#k{fill:url(#g)}', '.x #x-k{fill:url(#x-g)}'],
    ['@media (width < 600px){.a{gap:0}}', '@media (width < 600px){.x .a{gap:0}}'],
    ['@container (min-width: 1px){.a{gap:0}}', '@container (min-width: 1px){.x .a{gap:0}}'],
  ])('%s', (input, expected) => {
    expect(s(input).replace(/:\s/g, ':')).toBe(expected.replace(/:\s/g, ':'))
  })

  it('prefixes keyframe names', () => {
    expect(s('@keyframes pop{from{opacity:0}to{opacity:1}}.a{animation:pop 1s ease}')).toBe(
      '@keyframes x-pop{from{opacity:0}to{opacity:1}}.x .a{animation:x-pop 1s ease}',
    )
  })

  it.each([
    '@import url("https://evil.io/x.css");',
    '@\\69mport "x";',
    '@font-face{font-family:a;src:url(https://evil.io/a)}',
    '@charset "x";',
    '@layer a{.b{gap:0}}',
    '+ .outside{gap:0}',
    '~ .outside{gap:0}',
    ':root + .outside{gap:0}',
    ':scope.a ~ .outside{gap:0}',
    '.a:is({gap:0}',
    '.a\\{gap:0}',
  ])('drops %j', (input) => {
    expect(s(input)).toBe('')
  })

  it('drops nested rules but keeps the declarations around them', () => {
    expect(s('.a{color:red;& + .b{gap:0}margin:0}')).toBe('.x .a{color:red;margin:0}')
  })

  it('keeps every rule scoped when values try to swallow the boundary', () => {
    for (const css of [
      '.a{color:"x\n}.b{content:"} body{gap:0} .c{color:"}',
      '.a{color:red\\}body{gap:0}',
      '.a{width:calc(1px}body{gap:0}',
      '/* " */.a{gap:0}/* */body{gap:0}',
      '.a{--v:{};gap:0}body{gap:0}',
      '}}} body{gap:0}',
    ]) {
      for (const m of s(css).matchAll(/([^{}]*)\{/g)) expect(m[1]).toMatch(/^\.x/)
    }
  })

  it('cannot close the style element', () => {
    for (const css of [
      '.a{content:"</style><script>alert(1)</script>"}',
      '.a{content:"<</style>"}',
      '.a{background:url("data:image/svg+xml,</style><script>")}',
      '@media (width<</style>){.a{gap:0}}',
    ]) {
      expect(s(css)).not.toMatch(/<\s*\/|<script/i)
    }
  })
})

describe('staying inside the block', () => {
  // Each of these made the browser close an element early, so that the end tag
  // written for it closed the wrapper instead.
  it.each([
    '<table><div><table></table></div></table>',
    '<table><section><table></table></section></table>',
    '<ul><li><div><li></li></div></li></ul>',
    '<dl><dt><div><dd></dd></div></dt></dl>',
    '<li><div></div></li>',
    '<p><div></p></div>',
    '<table><tr><td><div><td></td></div></td></tr></table>',
    '<svg><foreignObject><table><div><table></table></div></table></foreignObject></svg>',
  ])('%s', (source) => {
    const block = sanitizeHtml(source.repeat(3))
    const { childNodes } = parseFragment(`<li><div>${block}</div><i></i></li>`)
    const [li] = childNodes as unknown as [{ childNodes: { nodeName: string }[] }]
    expect(childNodes).toHaveLength(1)
    expect(li.childNodes.map((n) => n.nodeName)).toEqual(['div', 'i'])
  })

  it('leaves no link open behind an svg description', () => {
    expect(sanitizeHtml('<svg><desc>a<a href="https://x.io"/></desc></svg>')).toBe(
      '<svg><desc>a</desc></svg>',
    )
  })

  it('supplies the table parts a browser would', () => {
    expect(sanitizeHtml('<table><td>1<td>2<tr><td>3</table>')).toBe(
      '<table><tbody><tr><td>1</td><td>2</td></tr><tr><td>3</td></tr></tbody></table>',
    )
  })

  it('drops classes that belong to the page', () => {
    expect(sanitizeHtml('<p class="a verso-slide is-current layout-x {{v}}">x</p>')).toBe(
      '<p class="a">x</p>',
    )
  })

  it.each([
    'position:fixed',
    'POSITION: fixed !important',
    'pos\\69tion:f\\69xed',
    '--p:fixed;position:var(--p)',
    'position:{{p}}',
  ])('refuses %s', (css) => {
    expect(sanitizeHtml(`<p style="${css}">x</p>`)).not.toMatch(/(^|[;"])position/i)
    expect(scopeCss(`p{${css}}`, 'x')).not.toMatch(/[;{]position/i)
  })

  it('allows the other positions', () => {
    expect(sanitizeHtml('<p style="position:absolute;top:0">x</p>')).toContain('position:absolute')
  })

  it.each([
    // Ends a string for the browser, but looks like part of it.
    '@media "\f{}body{gap:0}x"{p{gap:0}}',
    '.a{color:"\f} body{gap:0} ";gap:0}',
    '.a{color:"\r} body{gap:0} ";gap:0}',
    // Used to become a comment once "<" was removed.
    '@media x/<*{b{--b:*/;gap:0}}body{color:red}',
    '&body{gap:0}',
    ':root:not([a=")"] ) + .after{gap:0}',
    'p{background:image-set("https://x.io/a.png" 1x)}',
    'p{background:url<(https://x.io/a.png)}',
  ])('keeps %j in scope', (css) => {
    const out = scopeCss(css, 'x')
    expect(out).not.toMatch(/[\f\r]|image-set|url|\+/)
    for (const [, selector] of out.matchAll(/(?:^|\})([^{}]*)\{/g))
      expect(selector).toMatch(/^\.x( |$)/)
  })
})
