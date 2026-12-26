import { describe, expect, it } from 'vitest'
import { inline, inlineToPlainText } from './inline.js'

const f = (s: string) => inline(s).value

describe('inline formatting', () => {
  it.each([
    ['**bold**', '<strong>bold</strong>'],
    ['*it* and _it_', '<em>it</em> and <em>it</em>'],
    ['~~old~~', '<del>old</del>'],
    ['==key==', '<mark class="verso-mark">key</mark>'],
    ['`a < b`', '<code class="verso-inline-code">a &lt; b</code>'],
    ['`` a`b ``', '<code class="verso-inline-code">a`b</code>'],
    ['a\nb', 'a<br>b'],
    ['**a *b* c**', '<strong>a <em>b</em> c</strong>'],
    ['*a **b***', '<em>a <strong>b</strong></em>'],
    ['***x***', '<strong><em>x</em></strong>'],
    ['==up **12%**==', '<mark class="verso-mark">up <strong>12%</strong></mark>'],
  ])('%s', (input, expected) => {
    expect(f(input)).toBe(expected)
  })

  it.each([
    'snake_case_name and other_name_here',
    '2 * 3 * 4',
    'a == b',
    'Revenue* and cost*',
    '**open',
    'open**',
    '****',
    '== ==',
    '`open',
    '[label]',
    '[label](open',
    '~5% to ~9%',
  ])('leaves %s alone', (input) => {
    expect(f(input)).toBe(input)
  })

  it('honours backslash escapes', () => {
    expect(f('\\*not em\\*')).toBe('*not em*')
    expect(f('\\<b\\>')).toBe('&lt;b&gt;')
    expect(f('C:\\new')).toBe('C:\\new')
    expect(f('**a \\** b**')).toBe('<strong>a ** b</strong>')
  })

  it('does not parse markers inside code spans', () => {
    expect(f('`**x**`')).toBe('<code class="verso-inline-code">**x**</code>')
    expect(f('**a `**` b**')).toBe('<strong>a <code class="verso-inline-code">**</code> b</strong>')
  })

  it('keeps {{variables}} intact', () => {
    expect(f('{{a_b}} and {{ c_d }}')).toBe('{{a_b}} and {{ c_d }}')
    expect(f('**{{client_name}}**')).toBe('<strong>{{client_name}}</strong>')
    expect(f('\\{\\{literal}}')).toBe('&#123;&#123;literal}}')
  })

  it('renders links', () => {
    expect(f('[Docs](https://x.io/a?b=1&c=2)')).toBe(
      '<a class="verso-link" href="https://x.io/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">Docs</a>',
    )
    expect(f('[a](#s) [b](./x) [c](mailto:a@b.co)')).toBe(
      '<a class="verso-link" href="#s">a</a> <a class="verso-link" href="./x">b</a> <a class="verso-link" href="mailto:a@b.co">c</a>',
    )
    expect(f('[w](https://e.org/A_(b))')).toContain('href="https://e.org/A_(b)"')
    expect(f('[**b**](#x)')).toContain('<strong>b</strong></a>')
  })

  it('tolerates missing input', () => {
    expect(inline(undefined).value).toBe('')
    expect(inline(null).value).toBe('')
  })
})

describe('inline formatting, hostile input', () => {
  it.each([
    '[x](javascript:alert(1))',
    '[x](JaVaScRiPt:alert(1))',
    '[x]( javascript:alert(1))',
    '[x](java\tscript:alert(1))',
    '[x](\u0001javascript:alert(1))',
    '[x](data:text/html,<script>alert(1)</script>)',
    '[x](data:image/svg+xml,<svg onload=alert(1)>)',
    '[x](vbscript:msgbox)',
    '[x](file:///etc/passwd)',
    '[x]({{evil}})',
    '[x](javascript{{colon}}alert(1))',
  ])('renders %j as text', (input) => {
    expect(f(input)).not.toMatch(/<(a|script|svg)\b/)
  })

  it.each([
    '<script>alert(1)</script>',
    '**<img src=x onerror=alert(1)>**',
    '`<svg onload=alert(1)>`',
    '[<b>x</b>](https://x.io)',
    '[x](https://x.io/"onmouseover="alert(1))',
    "[x](https://x.io/'onmouseover='alert(1))",
    '[x](https://x.io/><script>alert(1)</script>)',
    '**a ==b [c](https://x.io/"><img src=x>) d== e**',
    '\\<script\\>',
  ])('never emits foreign markup for %j', (input) => {
    const out = f(input)
    // Remove the tags this formatter writes. No angle bracket may remain.
    const rest = out.replace(
      /<\/?(strong|em|del|br)>|<\/?mark( class="verso-mark")?>|<\/?code( class="verso-inline-code")?>|<\/a>|<a class="verso-link" href="[^"<>]*"( target="_blank" rel="noopener noreferrer")?>/g,
      '',
    )
    expect(rest).not.toMatch(/[<>"]/)
  })

  it('survives pathological nesting', () => {
    expect(() => f('*a '.repeat(5000) + 'b* '.repeat(5000))).not.toThrow()
    expect(() => f('['.repeat(3000))).not.toThrow()
  })
})

describe('inlineToPlainText', () => {
  it.each([
    ['**Costs** fell *again*', 'Costs fell again'],
    ['==up **12%**== ~~now~~ `a < b`', 'up 12%\u00a0now a < b'],
    ['[R&D "plan"](https://x.io/?a=1&b=>)', 'R&D \u201cplan\u201d'],
    ['two\nlines', 'two lines'],
    ['2 * 3 and snake_case_name \\*', '2 * 3 and snake_case_name *'],
    ["<b>&amp;</b> 'x'", '<b>&amp;</b> \u2018x\u2019'],
    ['**{{client}}** plan', '{{client}} plan'],
  ])('%j', (input, expected) => {
    expect(inlineToPlainText(input)).toBe(expected)
  })

  it('tolerates missing input', () => {
    expect(inlineToPlainText(undefined)).toBe('')
  })
})
