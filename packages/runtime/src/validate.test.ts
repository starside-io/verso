import { Manifest, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { builtInComponents } from './components/index.js'
import { defineLayout } from './define.js'
import { html } from './html.js'
import { buildRegistry } from './registry.js'
import { renderDeck } from './render.js'
import { isBlockingIssue, validateDeck, validateSlide } from './validate.js'

const meta = {
  label: 'L',
  category: 'Core',
  description: 'd',
  whenToUse: 'w',
  usesTitle: true,
  usesHeader: true,
  example: {},
}

const split = defineLayout({
  name: 'split',
  meta: {
    ...meta,
    slots: [
      { name: 'left', description: 'Left side.', min: 1, max: 2 },
      { name: 'picture', description: 'The picture.', accepts: ['image'] },
    ],
  },
  render: (_s, ctx) =>
    html`${Object.values(ctx.slots).map((e) => e.map((b) => ctx.block(b.block, b.path)))}`,
})

// A user layout as written before metadata existed.
const bare = defineLayout({
  name: 'bare',
  render: (_s, ctx) => html`${ctx.blocks.map((b, i) => ctx.block(b, [i]))}`,
})

const registry = buildRegistry({
  builtIn: { layouts: [split, bare], components: builtInComponents },
})

const text = { type: 'text', text: 't' }
const check = (raw: object) => validateSlide(Slide.parse({ id: 's', ...raw }), registry)
const codes = (raw: object) => check(raw).map((i) => i.code)

describe('validateSlide', () => {
  it('accepts a valid slot slide', () => {
    expect(
      check({ layout: 'split', slots: { left: [text], picture: [{ type: 'image', src: 'a' }] } }),
    ).toEqual([])
  })

  it('reports an unknown layout with the closest names', () => {
    const [issue] = check({ layout: 'splitt' })
    expect(issue).toMatchObject({ severity: 'error', code: 'unknown-layout', slideId: 's' })
    expect(issue!.hint).toMatch(/^Closest names: "split"/)
  })

  it('reports unknown block types at any depth with their address', () => {
    const nested = { type: 'card', content: [text, { type: 'txt' }] }
    expect(check({ layout: 'split', slots: { left: [nested] } })).toMatchObject([
      { code: 'unknown-block-type', path: 'left:0.1', message: expect.stringContaining('"txt"') },
    ])
    expect(check({ layout: 'bare', content: [nested] })).toMatchObject([{ path: '0.1' }])
  })

  it('reports an unknown slot and suggests a name', () => {
    const issues = check({ layout: 'split', slots: { left: [text], pictures: [] } })
    expect(issues).toMatchObject([{ code: 'unknown-slot', path: 'slots.pictures' }])
    expect(issues[0]!.hint).toContain('Did you mean "picture"?')
  })

  it('reports slot min, max and accepted types', () => {
    expect(codes({ layout: 'split', slots: {} })).toEqual(['slot-too-few-blocks'])
    expect(codes({ layout: 'split', slots: { left: [text, text, text] } })).toEqual([
      'slot-too-many-blocks',
    ])
    expect(check({ layout: 'split', slots: { left: [text], picture: [text] } })).toMatchObject([
      { code: 'slot-wrong-block-type', path: 'picture:0', hint: expect.stringContaining('image') },
    ])
  })

  it('warns when content is shadowed by slots', () => {
    expect(check({ layout: 'split', slots: { left: [text] }, content: [text] })).toMatchObject([
      { severity: 'warning', code: 'content-not-rendered' },
    ])
  })

  it('leaves layouts without metadata alone', () => {
    expect(check({ layout: 'bare', slots: { anything: [text] } })).toEqual([])
    expect(check({ layout: 'bare', content: [text, text, text] })).toEqual([])
  })
})

describe('validateDeck', () => {
  it('reports slide_order mismatches and unknown paths', () => {
    const slides = new Map(
      [
        { id: 'intro', layout: 'bare', path_include: ['sales'] },
        { id: 'loose', layout: 'bare', content: [{ ...text, path_exclude: ['nope'] }] },
      ].map((raw) => [raw.id, Slide.parse(raw)]),
    )
    const manifest = Manifest.parse({
      title: 'X',
      paths: { full: { label: 'Full' } },
      slide_order: ['intro', { type: 'section', id: 'sec', title: 'Sec' }, 'intr0'],
    })
    const issues = validateDeck({ manifest, slides, registry })
    expect(issues.map((i) => [i.severity, i.code, i.slideId, i.path])).toEqual([
      ['error', 'missing-slide', 'intr0', 'slide_order'],
      ['warning', 'unknown-path', 'intro', 'path_include'],
      ['warning', 'orphan-slide', 'loose', undefined],
      ['warning', 'unknown-path', 'loose', '0'],
    ])
    expect(issues.some(isBlockingIssue)).toBe(false)
  })
})

describe('renderDeck with slots', () => {
  const render = (raw: object): string => {
    const manifest = Manifest.parse({
      title: 'X',
      theme: { name: 't', colors: { primary: '#000', secondary: '#111', classic: '#fff' } },
      slide_order: ['s'],
    })
    const slides = new Map([['s', Slide.parse({ id: 's', ...raw })]])
    return renderDeck({ manifest, slides, registry, pathId: 'full' }).slides[0]!.html
  }

  it('gives a layout without a mapping its content in the first slot', () => {
    expect(render({ layout: 'split', content: [text] })).toContain('data-block-path="0"')
  })

  it('exposes slot blocks as ctx.blocks to layouts without metadata', () => {
    expect(render({ layout: 'bare', slots: { a: [text], b: [text] } })).toMatch(
      /data-block-path="0".*data-block-path="1"/s,
    )
  })
})
