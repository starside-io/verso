import { type ContentBlock, Manifest, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { builtInComponents } from './components/index.js'
import { defineLayout, defineTheme } from './define.js'
import { slideDensity } from './density.js'
import { html } from './html.js'
import { buildRegistry } from './registry.js'
import { renderDeck } from './render.js'
import type { LayoutFrame } from './types.js'

const layout = (name: string, frame?: LayoutFrame) =>
  defineLayout({
    name,
    frame,
    render: (_s, ctx) => html`<div>${ctx.blocks.map((b, i) => ctx.block(b, [i]))}</div>`,
  })

const registry = buildRegistry({
  builtIn: {
    themes: [
      defineTheme({
        name: 'brand',
        colors: { primary: '#123456', secondary: '#4A90D9', classic: '#FFFFFF' },
        typography: { heading: 'Brand' },
        fonts: [{ family: 'Brand', src: 'assets/brand.woff2' }],
      }),
    ],
    layouts: [layout('content'), layout('cover', { footer: false, surface: 'emphasis' })],
    components: builtInComponents,
  },
})

const render = (deck: Record<string, unknown>, ...slides: Array<Record<string, unknown>>) => {
  const parsed = slides.map((s, i) => Slide.parse({ id: `s${i + 1}`, ...s }))
  const manifest = Manifest.parse({
    title: 'Deck',
    theme: 'brand',
    slide_order: parsed.map((s) => s.id),
    ...deck,
  })
  return renderDeck({
    manifest,
    slides: new Map(parsed.map((s) => [s.id, s])),
    registry,
    pathId: 'full',
  })
}

describe('footer', () => {
  it('is absent unless configured', () => {
    expect(render({}, {}).slides[0]!.html).not.toContain('verso-footer')
  })

  it('shows the page number by default, optionally with the total', () => {
    const [, second] = render({ footer: {} }, {}, {}).slides
    expect(second!.html).toContain('<span class="verso-footer-page">2</span>')
    const total = render({ footer: { page_format: 'n / total' } }, {}, {}).slides[0]!.html
    expect(total).toContain('<span class="verso-footer-page">1 / 2</span>')
    const none = render({ footer: { page_number: false, text: 'x' } }, {}).slides[0]!.html
    expect(none).not.toContain('verso-footer-page')
  })

  it('takes text with variables, a logo and the current section', () => {
    const out = render(
      {
        footer: { text: '{{deckTitle}} <b>', logo: 'assets/logo.svg', section: true },
        slide_order: ['s1', { type: 'section', id: 'a', title: '**Part** one' }, 's2'],
      },
      {},
      {},
    ).slides
    expect(out[0]!.html).not.toContain('verso-footer-section')
    expect(out[1]!.html).toContain('<span class="verso-footer-section">Part one</span>')
    expect(out[1]!.html).toContain('<span class="verso-footer-text">Deck &lt;b&gt;</span>')
    expect(out[1]!.html).toContain('src="assets/logo.svg"')
  })

  it('leaves out covers and slides that opt out', () => {
    const out = render({ footer: {} }, { layout: 'cover' }, { hide_footer: true }, {}).slides
    expect(out.map((s) => s.html.includes('verso-footer-page'))).toEqual([false, false, true])
  })

  it('shares one row with the watermark', () => {
    const deck = { footer: {}, watermark: { text: 'DRAFT', position: 'bottom-right' } }
    const { html: out } = render(deck, {}).slides[0]!
    const end = out.slice(out.indexOf('verso-footer-end'))
    expect(end).toMatch(/verso-watermark[\s\S]*DRAFT[\s\S]*verso-footer-page/)
    expect(render(deck, { layout: 'cover' }).slides[0]!.html).toContain('DRAFT')
  })
})

describe('source line', () => {
  const source = (text: string) => render({}, { source: text }).slides[0]!.html

  it('adds the prefix once and formats inline text', () => {
    expect(source('Annual *report*')).toContain('>Source: Annual <em>report</em></div>')
    expect(source('Sources: a, b')).toContain('>Sources: a, b</div>')
    expect(source('Note: rounded')).toContain('>Note: rounded</div>')
    expect(source('1 Excludes one-offs')).toMatch(/>1\sExcludes one-offs<\/div>/)
    expect(source('212 tenders')).toMatch(/>Source: 212\stenders<\/div>/)
  })

  it('is absent without a source', () => {
    expect(source('  ')).not.toContain('verso-source')
  })
})

describe('slide attributes', () => {
  it('stamps surface from the layout unless the slide sets its own background', () => {
    const [cover, own] = render(
      {},
      { layout: 'cover' },
      { layout: 'cover', style_overrides: { background: '#000000' } },
    ).slides
    expect(cover!.html).toContain('data-surface="emphasis"')
    expect(own!.html).not.toContain('data-surface')
  })

  it('emits theme tokens on the slide and font faces on the deck', () => {
    const out = render({}, {})
    expect(out.slides[0]!.html).toContain('--font-heading:Brand, ')
    expect(out.slides[0]!.html).toContain('--color-foreground:#')
    expect(out.fontCss).toContain('url("assets/brand.woff2")')
  })

  it('restates colors only on blocks that override them', () => {
    const out = render(
      {},
      {
        content: [
          { type: 'text', text: 'a' },
          { type: 'text', text: 'b', style_overrides: { primary: '#ff0000' } },
        ],
      },
    ).slides[0]!.html
    expect(out).toContain('data-block-path="0"><p')
    expect(out).toMatch(/data-block-path="1" style="--color-primary:#ff0000/)
  })
})

describe('slideDensity', () => {
  const text = (words: number): ContentBlock => ({ type: 'text', text: 'word '.repeat(words) })

  it('grades by word and item count, through nested blocks', () => {
    expect(slideDensity([])).toBe('sparse')
    expect(slideDensity([text(20)])).toBe('sparse')
    expect(slideDensity([text(70)])).toBe('normal')
    expect(slideDensity([{ type: 'card', content: [text(140)] }])).toBe('dense')
    const items = Array.from({ length: 24 }, () => 'x')
    expect(slideDensity([{ type: 'bullets', items }])).toBe('dense')
  })

  it('never calls a slide with a table or chart sparse', () => {
    expect(slideDensity([{ type: 'table', columns: ['a'], rows: [['b']] }])).toBe('normal')
  })
})
