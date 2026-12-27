import {
  type DeckIssue,
  buildRegistry,
  isBlockingIssue,
  renderDeck,
  validateSlide,
} from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import { type ContentBlock, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { findStaleOutputs } from '../scripts/generate.js'
import { MATRIX_CONTENT, buildMatrixDeck } from '../scripts/matrix.js'
import { builtInLayouts, layoutCatalog, migrateSlideToSlots } from './index.js'

const registry = buildRegistry({
  builtIn: { layouts: builtInLayouts, components: builtInComponents },
})
const layoutNames = builtInLayouts.map((l) => l.name)
const { manifest } = buildMatrixDeck([], {})

const render = (slide: Slide): string =>
  renderDeck({
    manifest: { ...manifest, slide_order: [slide.id] },
    slides: new Map([[slide.id, slide]]),
    registry,
    pathId: 'a',
  }).slides[0]!.html

const text = (value: string): ContentBlock => ({ type: 'text', text: value })
const legacy = (layout: string, content: unknown[]): Slide =>
  Slide.parse({ id: 'my-slide', layout, content })
const messages = (slide: Slide): string =>
  validateSlide(slide, registry)
    .map((i) => i.message)
    .join('\n')

describe('layout catalog', () => {
  it('has unique names and an entry per layout', () => {
    expect(new Set(layoutNames).size).toBe(37)
    expect(layoutCatalog.map((l) => l.name)).toEqual(layoutNames)
  })

  it('has fresh generated outputs (run the generate script if this fails)', () => {
    expect(findStaleOutputs()).toEqual([])
  })

  it.each(layoutCatalog)('$name: metadata is complete', (entry) => {
    for (const field of ['label', 'category', 'description', 'whenToUse'] as const) {
      expect(entry[field].length).toBeGreaterThan(3)
    }
    expect(entry.slots.every((s) => s.description.length > 10)).toBe(true)
    if (entry.aliasOf) expect(layoutNames).toContain(entry.aliasOf)
  })

  it.each(layoutCatalog)('$name: title and header take inline formatting', (entry) => {
    const example = Slide.parse(entry.example)
    const out = render({ ...example, title: 'A **title**', header: 'A **header**' })
    if (entry.usesTitle) expect(out).toContain('A <strong>title</strong>')
    if (entry.usesHeader) expect(out).toContain('A <strong>header</strong>')
    expect(out).not.toMatch(/\*\*(title|header)/)
  })

  it.each(layoutCatalog)('$name: example is valid, uses slots and renders', (entry) => {
    const example = Slide.parse(entry.example)
    expect(example.id).toBe(entry.name)
    expect(example.layout).toBe(entry.name)
    expect(example.content).toEqual([])
    expect(validateSlide(example, registry)).toEqual([])

    const html = render(example)
    expect(html).not.toContain('verso-unknown-block')
    for (const [name, blocks] of Object.entries(example.slots ?? {})) {
      expect(entry.slots.map((s) => s.name)).toContain(name)
      expect(blocks.length).toBeGreaterThan(0)
    }
  })
})

describe('slot rendering', () => {
  it('addresses slot blocks and their children by slot name', () => {
    const html = render(
      Slide.parse({
        id: 's',
        layout: 'two-col',
        slots: { left: [text('a')], right: [{ type: 'card', content: [text('b')] }] },
      }),
    )
    for (const path of ['left:0', 'right:0', 'right:0.0']) {
      expect(html).toContain(`data-block-path="${path}"`)
    }
  })

  it('drops path-gated slot blocks but keeps source indices', () => {
    const html = render(
      Slide.parse({
        id: 's',
        layout: 'content',
        slots: { body: [{ ...text('hidden'), path_exclude: ['a'] }, text('shown')] },
      }),
    )
    expect(html).not.toContain('hidden')
    expect(html).toContain('data-block-path="body:1"')
  })

  it('keeps swot labels in place when an earlier quadrant is empty', () => {
    const html = render(
      Slide.parse({ id: 's', layout: 'swot', slots: { opportunities: [text('open market')] } }),
    )
    expect(html.match(/data-quadrant="\w+"/g)).toEqual([
      'data-quadrant="strengths"',
      'data-quadrant="weaknesses"',
      'data-quadrant="opportunities"',
    ])
  })
})

describe('roadmap labels', () => {
  const render4 = (columns: ContentBlock[]) =>
    render(Slide.parse({ id: 's', layout: 'roadmap', slots: { columns } }))
  const labels = (html: string) =>
    [...html.matchAll(/verso-roadmap-label">([^<]*)</g)].map((m) => m[1])

  it('numbers quarters when the periods are not named', () => {
    expect(labels(render4([text('a'), text('b')]))).toEqual(['Q1', 'Q2'])
  })

  it('takes a heading as the name of its period and prints it once', () => {
    const html = render4([
      { type: 'heading', text: 'H1 2027' },
      text('a'),
      text('b'),
      { type: 'heading', text: 'H2 2027' },
      text('c'),
    ])
    expect(labels(html)).toEqual(['H1 2027', 'H2 2027'])
    expect(html.match(/H1 2027/g)).toHaveLength(1)
  })
})

describe('executive summary', () => {
  const card = (header: string): ContentBlock => ({ type: 'card', header, content: [text('b')] })
  const findings = [card('One'), card('Two'), card('Three')]
  const slide = (slots: Record<string, ContentBlock[]>) =>
    Slide.parse({ id: 's', layout: 'executive-summary', slots })

  it('numbers the findings and draws the panel only when there is an ask', () => {
    const plain = render(slide({ statement: [text('a')], findings }))
    expect([...plain.matchAll(/verso-exec-num">(\d)</g)].map((m) => m[1])).toEqual(['1', '2', '3'])
    expect(plain).not.toContain('verso-aside')
    const asking = render(slide({ statement: [text('a')], findings, ask: [card('Ask')] }))
    expect(asking).toContain('data-ask')
    expect(asking).toContain('verso-aside')
  })

  it('needs a statement and three or four findings', () => {
    const codes = validateSlide(slide({ findings: findings.slice(1) }), registry).map((i) => i.path)
    expect(codes).toEqual(['slots.statement', 'slots.findings'])
  })
})

describe('agenda tracker', () => {
  const current = (agenda_current?: number | string) =>
    render(
      Slide.parse({
        id: 's',
        layout: 'agenda',
        agenda_current,
        slots: { items: [{ type: 'bullets', items: ['One', 'Two'] }] },
      }),
    )

  it('marks one topic by position and ignores a position that does not exist', () => {
    for (const at of [2, '2']) {
      expect(current(at)).toMatch(/is-current" aria-current="step"><span>Two/)
      expect(current(at)).toContain('data-tracking')
    }
    for (const at of [undefined, 9, 'gone']) expect(current(at)).not.toContain('data-tracking')
  })

  it('finds a section of the deck outline by id', () => {
    const slide = Slide.parse({ id: 's', layout: 'agenda', agenda_current: 'b' })
    const section = (id: string) => ({ type: 'section' as const, id, title: `Part ${id}` })
    const { html } = renderDeck({
      manifest: { ...manifest, slide_order: [section('a'), 's', section('b')] },
      slides: { s: slide },
      registry,
      pathId: 'a',
    }).slides[0]!
    expect(html).toMatch(/is-current" aria-current="step"><span>Part b/)
  })
})

describe('compare figures', () => {
  it('keeps a level 1 number as a figure and other headings as the strip', () => {
    const html = render(
      Slide.parse({
        id: 's',
        layout: 'compare',
        slots: {
          left: [
            { type: 'heading', text: 'Today' },
            { type: 'heading', level: 1, text: '11 days' },
          ],
          right: [{ type: 'heading', level: 1, text: '4 hours' }],
        },
      }),
    )
    expect(html.match(/verso-compare-header/g)).toHaveLength(1)
    expect(html.match(/data-figure/g)).toHaveLength(2)
  })
})

describe('legacy content rules', () => {
  it('two-col needs an even number of blocks, at least 2', () => {
    expect(messages(legacy('two-col', [text('lonely')]))).toMatch(
      /my-slide.*two-col.*at least 2 blocks \(one per column\)/,
    )
    expect(messages(legacy('two-col', ['a', 'b', 'c'].map(text)))).toMatch(/multiple of 2/)
    expect(messages(legacy('two-col', ['a', 'b'].map(text)))).toBe('')
    expect(messages(legacy('two-col', ['a', 'b', 'c', 'd'].map(text)))).toBe('')
  })

  it('three-col needs a multiple of 3', () => {
    expect(messages(legacy('three-col', ['a', 'b'].map(text)))).toMatch(/three-col.*at least 3/)
    expect(messages(legacy('three-col', ['a', 'b', 'c', 'd'].map(text)))).toMatch(/multiple of 3/)
  })

  it('image-left needs an image block', () => {
    expect(messages(legacy('image-left', [text('just words')]))).toMatch(/no image block/)
    const ok = legacy('image-left', [{ type: 'image', src: 'a.png' }, text('caption')])
    expect(messages(ok)).toBe('')
  })

  it('compare needs a heading per side', () => {
    const side = (name: string) => [{ type: 'heading', text: name }, text('point')]
    expect(messages(legacy('compare', side('Pros')))).toMatch(/only 1 heading block\./)
    expect(messages(legacy('compare', [...side('Pros'), ...side('Cons')]))).toBe('')
  })

  it('content and agenda accept an empty slide', () => {
    expect(messages(legacy('content', []))).toBe('')
    expect(messages(legacy('agenda', []))).toBe('')
  })

  it('warns about blocks the layout does not show', () => {
    const issues = validateSlide(legacy('quad', ['a', 'b', 'c', 'd', 'e'].map(text)), registry)
    expect(issues.map((i) => [i.severity, i.code])).toEqual([['warning', 'content-not-rendered']])
  })
})

describe('migrateSlideToSlots', () => {
  const stripPaths = (html: string): string => html.replace(/ data-block-path="[^"]*"/g, '')
  const layoutOf = (slide: Slide) => registry.layouts.get(slide.layout)!

  it('moves blocks to the slots the positional rules picked', () => {
    const image = { type: 'image', src: 'a.png' } as const
    const before = legacy('image-right', [text('a'), image, text('b')])
    const after = migrateSlideToSlots(before, layoutOf(before))
    expect(after.slots).toEqual({ image: [image], body: [text('a'), text('b')] })
    expect(after.content).toEqual([])
    expect(before.slots).toBeUndefined()
  })

  it('keeps blocks that were never shown in content', () => {
    const before = legacy('quad', ['a', 'b', 'c', 'd', 'extra'].map(text))
    const after = migrateSlideToSlots(before, layoutOf(before))
    expect(after.slots?.cells).toHaveLength(4)
    expect(after.content).toEqual([text('extra')])
  })

  it('returns the slide untouched when there is nothing to convert', () => {
    const onSlots = Slide.parse({ id: 's', slots: { body: [text('a')] } })
    expect(migrateSlideToSlots(onSlots, layoutOf(onSlots))).toBe(onSlots)
    const empty = legacy('agenda', [])
    expect(migrateSlideToSlots(empty, layoutOf(empty))).toBe(empty)
    const hidden = legacy('title-only', [text('never shown')])
    expect(migrateSlideToSlots(hidden, layoutOf(hidden))).toBe(hidden)
  })

  it.each(layoutNames)('%s: renders the same before and after, and stays valid', (name) => {
    const { slides } = buildMatrixDeck([name], MATRIX_CONTENT)
    const blocking = (s: Slide): DeckIssue[] => validateSlide(s, registry).filter(isBlockingIssue)
    for (const slide of slides.values()) {
      const migrated = migrateSlideToSlots(slide, layoutOf(slide))
      expect(stripPaths(render(migrated)), slide.id).toBe(stripPaths(render(slide)))
      if (blocking(slide).length > 0) continue
      // Slots are stricter in one case: the slot that gives the layout its
      // point (the quote, the number, the KPI row, the findings) may no longer be missing.
      const unexpected = blocking(migrated).filter(
        (i) =>
          ![
            'slots.image',
            'slots.quote',
            'slots.number',
            'slots.kpis',
            'slots.statement',
            'slots.findings',
          ].includes(i.path!),
      )
      expect(unexpected, slide.id).toEqual([])
    }
  })
})
