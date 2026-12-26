import { Manifest, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { builtInComponents } from './components/index.js'
import { defineLayout, defineTheme } from './define.js'
import { html } from './html.js'
import { buildRegistry } from './registry.js'
import { renderDeck } from './render.js'

const slate = defineTheme({
  name: 'verso-slate',
  colors: { primary: '#1A3C6E', secondary: '#4A90D9', classic: '#F4F4F4' },
})

const content = defineLayout({
  name: 'content',
  render: (slide, ctx) =>
    html`<header>${slide.title ?? ''}</header><main>${ctx.blocks.map((b) => ctx.block(b))}</main>`,
})

const registry = buildRegistry({
  builtIn: { themes: [slate], layouts: [content], components: builtInComponents },
})

describe('renderDeck', () => {
  it('renders only slides for the active path with cascade applied', () => {
    const manifest = Manifest.parse({
      title: 'X',
      theme: 'verso-slate',
      paths: { ba: { label: 'BA' } },
      slide_order: ['intro', 'ba-deep'],
    })
    const slides = new Map<string, Slide>([
      [
        'intro',
        Slide.parse({ id: 'intro', title: 'Hi', content: [{ type: 'text', text: 'hello' }] }),
      ],
      [
        'ba-deep',
        Slide.parse({
          id: 'ba-deep',
          title: 'BA',
          path_include: ['ba'],
          style_overrides: { primary: '#D95B4A' },
          content: [{ type: 'bullets', items: ['a', 'b'] }],
        }),
      ],
    ])

    const out = renderDeck({ manifest, slides, registry, pathId: 'ba' })
    expect(out.slides.length).toBe(2)
    expect(out.slides[0]!.html).toContain('Hi')
    expect(out.slides[1]!.html).toContain('--color-primary:#D95B4A')
    expect(out.slides[1]!.html).toContain('<li>a</li>')
  })

  it('throws a clear error when the manifest theme is unknown', () => {
    const manifest = Manifest.parse({ title: 'X', theme: 'no-such-theme' })
    expect(() => renderDeck({ manifest, slides: new Map(), registry, pathId: 'full' })).toThrow(
      /Theme "no-such-theme" not found/,
    )
  })

  it('resolves an inline theme without registry lookup', () => {
    const manifest = Manifest.parse({
      title: 'inline',
      theme: { name: 'inline', colors: { primary: '#abcdef', secondary: '#222', classic: '#fff' } },
      paths: { full: { label: 'Full' } },
      slide_order: ['s'],
    })
    const slides = new Map<string, Slide>([['s', Slide.parse({ id: 's', title: 'Hi' })]])
    const out = renderDeck({ manifest, slides, registry, pathId: 'full' })
    expect(out.theme.name).toBe('inline')
    expect(out.slides[0]!.html).toContain('--color-primary:#abcdef')
  })

  it('escapes user content in components', () => {
    const manifest = Manifest.parse({
      title: 'X',
      paths: { full: { label: 'Full' } },
      slide_order: ['s'],
    })
    const slides = new Map<string, Slide>([
      [
        's',
        Slide.parse({
          id: 's',
          content: [{ type: 'text', text: '<script>alert(1)</script>' }],
        }),
      ],
    ])
    const out = renderDeck({ manifest, slides, registry, pathId: 'full' })
    expect(out.slides[0]!.html).not.toContain('<script>')
    expect(out.slides[0]!.html).toContain('&lt;script&gt;')
  })
})

describe('deck outline', () => {
  it('lists titles as plain text', () => {
    const outline = defineLayout({
      name: 'content',
      render: (_slide, ctx) => html`${ctx.deckOutline.map((e) => `[${e.title}]`)}`,
    })
    const slides = [
      { id: 'a', title: '**Costs** & risks' },
      { id: 'b', header: '*Kicker*' },
      { id: 'c' },
    ].map((raw) => Slide.parse(raw))
    const manifest = Manifest.parse({
      title: 'X',
      slide_order: [{ type: 'section', id: 's', title: '==One==' }, 'a', 'b', 'c'],
    })
    const out = renderDeck({
      manifest,
      slides: new Map(slides.map((s) => [s.id, s])),
      registry: buildRegistry({ builtIn: { themes: [slate], layouts: [outline] } }),
      pathId: 'full',
    })
    expect(out.slides[0]!.html).toContain('[One][Costs &amp; risks][Kicker][c]')
  })
})

describe('rich content blocks', () => {
  const render = (block: unknown, variables?: Record<string, string>): string => {
    const manifest = Manifest.parse({
      title: 'X',
      theme: 'verso-slate',
      paths: { full: { label: 'Full' } },
      slide_order: ['s'],
      ...(variables ? { variables } : {}),
    })
    const slide = Slide.parse({ id: 's', content: [block] })
    const out = renderDeck({ manifest, slides: new Map([['s', slide]]), registry, pathId: 'full' })
    return out.slides[0]!.html
  }

  it.each([
    { type: 'heading', text: '**x**' },
    { type: 'text', text: '**x**' },
    { type: 'bullets', items: ['**x**'] },
    { type: 'bullets', items: [{ text: '**x**' }] },
    { type: 'quote', text: 'q', attribution: '**x**' },
    { type: 'quote', text: '**x**' },
    { type: 'callout', text: '**x**' },
    { type: 'badge', text: '**x**' },
    { type: 'image', src: 'a.png', caption: '**x**' },
    { type: 'card', header: '**x**', content: [] },
    { type: 'table', columns: ['**x**'], rows: [] },
    { type: 'table', columns: ['a'], rows: [['**x**']] },
    { type: 'table', columns: ['a'], rows: [], caption: '**x**' },
  ])('formats inline text in %j', (block) => {
    expect(render(block)).toContain('<strong>x</strong>')
  })

  it('leaves code sources and attributes literal', () => {
    expect(render({ type: 'code', source: '**x**' })).toContain('<code>**x**</code>')
    expect(render({ type: 'image', src: 'a.png', alt: '**x**' })).toContain('alt="**x**"')
  })

  it('substitutes variables inside formatted text and escapes their values', () => {
    const block = { type: 'text', text: '**{{first_name}}** {{constructor}}' }
    const out = render(block, { first_name: '<script>"A"&B</script>' })
    expect(out).toContain(
      '<strong>&lt;script&gt;&quot;A&quot;&amp;B&lt;/script&gt;</strong> {{constructor}}',
    )
  })

  it('renders two bullet levels and ignores deeper ones', () => {
    const out = render({
      type: 'bullets',
      items: ['a', { text: 'b', children: ['c', { text: 'd', children: ['deep'] }] }],
    })
    expect(out).toContain('<li>b<ul class="verso-bullets-nested"><li>c</li><li>d</li></ul></li>')
    expect(out).not.toContain('deep')
  })

  it('renders a table with semantic markup, alignment and highlights', () => {
    const out = render({
      type: 'table',
      caption: 'Revenue by region',
      columns: ['Region', 'FY25', { label: 'Note', align: 'center', width: '30%' }],
      rows: [
        ['EMEA', '1,204', 'ok'],
        ['APAC', 'n/a', '12'],
        ['Total', '**(12.5%)**', ''],
      ],
      highlight_rows: [1],
      highlight_columns: [1],
      total_row: true,
      density: 'compact',
      zebra: true,
    })
    expect(out).toContain('<caption>Revenue by region</caption>')
    expect(out).toContain('data-density="compact" data-zebra="true"')
    expect(out).toContain('<col style="width:30%">')
    expect(out).toContain('<th scope="col" data-align="right" class="is-highlight-col">FY25</th>')
    expect(out).toContain('<th scope="row" data-align="left" class="">EMEA</th>')
    expect(out).toContain('<td data-align="right" class="is-highlight-col">n/a</td>')
    expect(out).toContain(
      '<td data-align="center" class=""><span class="verso-digits">12</span></td>',
    )
    expect(out).toContain('<tr class="is-highlight-row">')
    expect(out).toContain('<tr class="is-total-row">')
  })

  it('pads ragged rows and tolerates blocks that skipped the schema', () => {
    const out = render({ type: 'table', columns: ['a'], rows: [['x', 2], ['y']] })
    expect(out).toContain(
      '<td data-align="right" class=""><span class="verso-digits">2</span></td>',
    )
    expect(out.match(/<td/g)).toHaveLength(2)
    expect(render({ type: 'table' })).toContain('<table')
    expect(render({ type: 'svg' })).toContain('verso-svg')
    expect(render({ type: 'html' })).toContain('verso-html')
  })

  it('ignores column widths that are not plain lengths', () => {
    const out = render({
      type: 'table',
      columns: [{ label: 'a', width: '1px;background:url(x)' }],
      rows: [],
    })
    expect(out).not.toContain('<col')
  })

  it('renders svg with an accessible label and a sanitized source', () => {
    const out = render({
      type: 'svg',
      alt: 'A "box"',
      width: '320',
      source: '<svg viewBox="0 0 1 1" onload="x()"><rect fill="var(--color-primary)"/></svg>',
    })
    expect(out).toContain('role="img" aria-label="A &quot;box&quot;"')
    expect(out).toContain('style="width:320px"')
    expect(out).toContain('<svg viewBox="0 0 1 1"><rect fill="var(--color-primary)"/></svg>')
  })

  it('renders html with css scoped to the wrapper', () => {
    const out = render({
      type: 'html',
      source: '<p class="k" onclick="x()">hi</p><script>x()</script>',
      css: '.k{color:red}',
    })
    expect(out).toMatch(
      /<div class="verso-html (vx\w+)"><style>\.\1 \.k\{color:red\}<\/style><p class="k">hi<\/p><\/div>/,
    )
  })

  it('does not let a variable reintroduce markup or a script url', () => {
    const evil = { v: 'javascript:alert(1)', w: '"><script>x()</script>' }
    const out = render(
      { type: 'html', source: '<a href="{{v}}" title="{{w}}">{{w}}</a><p style="gap:{{w}}">' },
      evil,
    )
    expect(out).not.toContain('javascript:')
    expect(out).not.toContain('<script')
  })
})
