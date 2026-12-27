import { type ContentBlock, Manifest, Slide, Theme } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { builtInComponents } from './components/index.js'
import { defineLayout } from './define.js'
import { figure, figureChars, isFigure } from './figure.js'
import { inline } from './inline.js'
import { buildRegistry } from './registry.js'
import { renderDeck } from './render.js'

const f = (s: string) => inline(s).value.replace(/\u00a0/g, '~')

describe('typographic characters', () => {
  it.each([
    ['say "hi"', 'say \u201chi\u201d'],
    ['"**bold**" words', '\u201c<strong>bold</strong>\u201d words'],
    ['**"all"** of it', '<strong>\u201call\u201d</strong> of it'],
    ["it's the team's", 'it\u2019s the team\u2019s'],
    ["**Lyon**'s hub", '<strong>Lyon</strong>\u2019s hub'],
    ["'quoted' in the '90s", '\u2018quoted\u2019 in the \u201990s'],
    ['a 24" screen', 'a 24&quot; screen'],
    ['("x")', '(\u201cx\u201d)'],
    ['tone="a"', 'tone=\u201ca\u201d'],
    ['\\"straight\\"', '&quot;straight&quot;'],
    ['`"code" -5`', '<code class="verso-inline-code">&quot;code&quot; -5</code>'],
    ['[a](https://x.io/?q=-5)', 'href="https://x.io/?q=-5"'],
  ])('quotes: %s', (input, expected) => {
    expect(f(input)).toContain(expected)
  })

  it.each([
    ['-\u20ac140M', '\u2212\u20ac140M'],
    ['fell -64%', 'fell \u221264%'],
    ['**-5** (-3)', '<strong>\u22125</strong> (\u22123)'],
    ['2026-01-02 and A-4', '2026-01-02 and A-4'],
    ['well-known - and', 'well-known - and'],
  ])('minus: %s', (input, expected) => {
    expect(f(input)).toBe(expected)
  })

  it.each([
    ['from 11 hours to 4', 'from 11~hours to 4'],
    ['**150** days', '<strong>150</strong>~days'],
    ['$1.5 million', '$1.5~million'],
    ['within 8 km. The', 'within 8~km. The'],
    ['on 1 February 2027', 'on 1~February 2027'],
    ['24 MW and 5 A, 5 a year', '24~MW and 5~A, 5 a year'],
    // Only units. Any other word is free to move to the next line.
    ['$31M saved, 150 orders', '$31M saved, 150 orders'],
    ['by $24M without it', 'by $24M without it'],
    ['12 may leave', '12 may leave'],
    ['one: 15 closures', 'one: 15 closures'],
    ['$44M for phase', '$44M for phase'],
    ['in 2027 sales and 5 of 6', 'in 2027 sales and 5 of 6'],
    ['3 and 4', '3 and 4'],
    ['Phase A3 starts', 'Phase A3 starts'],
  ])('number and unit: %s', (input, expected) => {
    expect(f(input)).toBe(expected)
  })
})

describe('ranges', () => {
  it.each([
    ['from 61% to 76%.', 'from 61%~to~76%.'],
    ['**61% to 76%** more', '<strong>61%~to~76%</strong> more'],
    ['3.9 to 7.7 weeks', '3.9~to~7.7~weeks'],
    ['2027 to 2030', '2027~to~2030'],
    ['$44M to $62M', '$44M~to~$62M'],
  ])('keeps %s on one line', (input, expected) => {
    expect(f(input)).toBe(expected)
  })

  it.each([
    '$1,250,000 to $2,000,000',
    'We add 5 to the team',
    'close to 76%',
    'phase 2 to follow',
  ])('lets %s break', (input) => {
    expect(f(input)).toBe(input)
  })
})

describe('figures', () => {
  it('knows a short number from a sentence', () => {
    expect(['37%', '-\u20ac140M', '8 months', '4 of 6'].every(isFigure)).toBe(true)
    expect(['What we found', '260 redeployed to retained hubs'].some(isFigure)).toBe(false)
  })

  it('marks up the trailing word and counts it at half size', () => {
    expect(figure('8 months').value).toBe('8<span class="verso-unit">&nbsp;months</span>')
    expect(figure('1 in 5').value).not.toContain('verso-unit')
    expect(figureChars('8 months')).toBe(4.5)
    // An M is wider than a digit, a point narrower.
    expect(figureChars('$31M')).toBe(4.4)
    expect(figureChars('4.5')).toBe(2.5)
  })
})

describe('chart source', () => {
  const registry = buildRegistry({
    builtIn: {
      components: builtInComponents,
      layouts: [
        defineLayout({
          name: 'content',
          render: (_, ctx) => ctx.blocks.map((b) => ctx.block(b)) as never,
        }),
      ],
      themes: [
        Theme.parse({ name: 't', colors: { primary: '#123', secondary: '#456', classic: '#fff' } }),
      ],
    },
  })
  const chart = (extra = {}): ContentBlock => ({
    type: 'chart',
    kind: 'bar',
    categories: ["Today's"],
    series: [{ values: [1] }],
    highlight: { category: "Today's" },
    source: 'Survey',
    ...extra,
  })
  const render = (content: ContentBlock[], source?: string) =>
    renderDeck({
      manifest: Manifest.parse({
        title: 'T',
        theme: 't',
        slide_order: ['s'],
        paths: { full: { label: 'F' } },
      }),
      slides: { s: Slide.parse({ id: 's', content, source }) },
      registry,
      pathId: 'full',
    }).slides[0]!.html

  it('moves the only source of a slide to the slide source line, also from a card', () => {
    for (const blocks of [[chart()], [{ type: 'card', content: [chart()] } as ContentBlock]]) {
      const html = render(blocks)
      expect(html).toContain('<div class="verso-source">Source: Survey</div>')
      expect(html).not.toContain('verso-chart-source')
    }
  })

  it('leaves sources alone when the slide has one or there are several', () => {
    expect(render([chart()], 'Slide')).toContain('verso-chart-source')
    const two = render([chart(), chart({ source: 'Other' })])
    expect(two.match(/verso-chart-source/g)).toHaveLength(2)
    expect(two).not.toContain('class="verso-source"')
  })

  it('sets curly quotes in chart text without losing the highlight', () => {
    const html = render([chart()])
    expect(html).toContain('Today\u2019s')
    expect(html).not.toContain('cannot be drawn')
  })
})
