import type { ContentBlock, Manifest, Slide, Theme } from '@starside-io/verso-schema'
import { afterEach, describe, expect, it } from 'vitest'
import { builtInComponents } from './components/index.js'
import { defineLayout } from './define.js'
import { html } from './html.js'
import { applyIconAttrs, resolveIcon, setIconResolver } from './icons.js'
import { renderPathPicker } from './overlays.js'
import { buildRegistry } from './registry.js'
import { renderDeck } from './render.js'

// Everything a deck file can put on a page apart from the svg and html blocks.

const BAD = '<img src=x onerror=alert(1)>'
const theme: Theme = { name: 't', colors: { primary: '#111', secondary: '#222', classic: '#fff' } }
const layout = defineLayout({
  name: 'content',
  render: (_, ctx) => html`<div>${ctx.blocks.map((b, i) => ctx.block(b, [i]))}</div>`,
})
const registry = buildRegistry({
  builtIn: { themes: [theme], layouts: [layout], components: builtInComponents },
})

const render = (block: object, manifest: Partial<Manifest> = {}, slide: Partial<Slide> = {}) => {
  const deck = renderDeck({
    manifest: { title: 'T', theme: 't', paths: {}, slide_order: ['a'], ...manifest },
    slides: { a: { id: 'a', layout: 'content', content: [block as ContentBlock], ...slide } },
    registry,
    pathId: 'full',
  })
  return deck.slides[0]?.html ?? ''
}

afterEach(() => setIconResolver(() => null))

describe('icons', () => {
  const SVG = '<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>'

  it('keeps a label in its attribute, "$" patterns included', () => {
    for (const pattern of ["$'", '$`', '$&', '$$']) {
      const out = applyIconAttrs(SVG, 10, `${pattern}${BAD}"`)
      expect(out).not.toContain('<img')
      expect(out.match(/</g)).toHaveLength(3)
    }
  })

  it('never looks up a name that is a path', () => {
    const asked: string[] = []
    setIconResolver((name) => {
      asked.push(name)
      return SVG
    })
    for (const name of ['../../x', '/etc/x', 'a/../b', 'a?b', '..']) {
      expect(resolveIcon(name)).toBeNull()
      expect(resolveIcon('check', name as 'bold')).toBeNull()
    }
    expect(asked).toEqual([])
    expect(resolveIcon('check')).toBe(SVG)
  })

  it('escapes every field of a card header', () => {
    for (const field of ['icon', 'iconTone', 'iconWeight', 'tone', 'header']) {
      const out = render({ type: 'card', icon: 'x', content: [], [field]: `">${BAD}` })
      expect(out).not.toContain('<img')
    }
  })
})

describe('embeds', () => {
  const frame = (src: string, variables?: Record<string, string>) =>
    /<iframe[^>]*?src="([^"]*)"\s+sandbox="([^"]*)"/.exec(
      render({ type: 'embed', src }, { variables }),
    )

  it.each(['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', '{{v}}', 'blob:x'])(
    'does not load %j',
    (src) => {
      expect(frame(src, { v: 'javascript:alert(1)' })?.slice(1)).toEqual(['about:blank', ''])
    },
  )

  it('lets a foreign site keep its origin, but not a local page', () => {
    expect(frame('https://x.io/e')?.[2]).toContain('allow-same-origin')
    expect(frame('assets/page.html')?.[2]).toContain('allow-scripts')
    expect(frame('assets/page.html')?.[2]).not.toContain('allow-same-origin')
    expect(frame('https://x.io/e')?.[2]).not.toContain('top-navigation')
  })
})

describe('values that end up in CSS', () => {
  const INJECT = 'red;position:fixed;background:url(https://x.io/a)'

  it('ignores colors that are more than a color', () => {
    const out = render(
      { type: 'text', text: 'x', style_overrides: { primary: INJECT } },
      {
        style_overrides: { secondary: INJECT },
      },
    )
    expect(out).not.toMatch(/fixed|x\.io/)
    expect(out).toContain('--color-primary:#111')
  })

  it('puts a variable into a style only when it is a plain value', () => {
    const source = '<p style="color:{{v}}">{{v}}</p>'
    expect(render({ type: 'html', source }, { variables: { v: INJECT } })).toContain(
      `<p style="color:">${INJECT}</p>`,
    )
    expect(render({ type: 'html', source }, { variables: { v: 'rgb(1, 2, 3)' } })).toContain(
      '<p style="color:rgb(1, 2, 3)">',
    )
  })

  it('cannot confuse the search for style values with text that looks like one', () => {
    const source = 'a style=" <p style="color:{{v}}">x</p>'
    expect(render({ type: 'html', source }, { variables: { v: INJECT } })).not.toContain('fixed')
  })

  it('leaves the css of a block alone', () => {
    const css = '.a::before{content:"{\\{v}}"}'
    const out = render({ type: 'html', source: 'x', css }, { variables: { v: '"\n}body{gap:0}' } })
    expect(out).not.toContain('body{')
  })
})

it('escapes path names and colors in the path picker', () => {
  const target = { innerHTML: '' }
  const inject = '" autofocus onfocus="alert(1)'
  renderPathPicker(target as HTMLElement, {
    title: 'T',
    theme: 't',
    slide_order: [],
    paths: { [inject]: { label: BAD, color: `red${inject}` }, b: { label: 'B', color: '#0af' } },
  })
  expect(target.innerHTML).not.toMatch(/<img|" (?:autofocus|onfocus)/)
  expect(target.innerHTML).toContain('--path-accent:#0af')
})
