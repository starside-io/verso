import { layoutCatalog } from '@starside-io/verso-layouts'
import { type ContentBlock, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { flattenBlocks, getBlockAt, moveBlockAt, removeBlockAt, replaceBlockAt } from './blockTree'
import { applyReplacement, findInDeck, replaceAllInDeck } from './findReplace'
import { isValidSlideId, scaffoldSlide, slugify, uniqueId } from './scaffold'
import {
  appendBlock,
  convertToSlots,
  moveBlockToSlot,
  slideProblem,
  slotCountHint,
  slotsFor,
  switchLayout,
} from './slots'

const text = (value: string): ContentBlock => ({ type: 'text', text: value })
const card = (...content: ContentBlock[]): ContentBlock => ({ type: 'card', content })

const legacy = Slide.parse({ id: 's', content: [text('a'), card(text('b'), text('c'))] })
const slotted = Slide.parse({
  id: 's',
  layout: 'two-col',
  slots: { left: [text('a')], right: [card(text('b'), text('c')), text('d')] },
})

describe('blockTree', () => {
  it('reads content and slot addresses', () => {
    expect(getBlockAt(legacy, [1, 0])).toEqual(text('b'))
    expect(getBlockAt(slotted, ['right', 0, 1])).toEqual(text('c'))
    expect(getBlockAt(slotted, ['right', 9])).toBeNull()
    expect(getBlockAt(slotted, ['nope', 0])).toBeNull()
    expect(getBlockAt(legacy, [])).toBeNull()
  })

  it('replaces, removes and moves without touching other slots or the input', () => {
    const replaced = replaceBlockAt(slotted, ['right', 0, 1], text('new'))
    expect(getBlockAt(replaced, ['right', 0, 1])).toEqual(text('new'))
    expect(replaced.slots?.left).toBe(slotted.slots?.left)
    expect(getBlockAt(slotted, ['right', 0, 1])).toEqual(text('c'))

    expect(removeBlockAt(slotted, ['right', 0]).slots?.right).toEqual([text('d')])
    expect(moveBlockAt(slotted, ['right', 1], -1).slots?.right?.[0]).toEqual(text('d'))
    expect(moveBlockAt(slotted, ['left', 0], 1).slots).toEqual(slotted.slots)

    expect(removeBlockAt(legacy, [1, 0]).content[1]).toEqual(card(text('c')))
    expect(removeBlockAt(legacy, [])).toBe(legacy)
  })

  it('drops a slot with its last block, but stays a slot slide', () => {
    expect(removeBlockAt(slotted, ['left', 0]).slots).toEqual({ right: slotted.slots?.right })
    const only = Slide.parse({ id: 's', slots: { body: [text('a')] } })
    expect(removeBlockAt(only, ['body', 0]).slots).toEqual({})
  })

  it('lists every block with its address', () => {
    expect(flattenBlocks(legacy).map((e) => e.path)).toEqual([[0], [1], [1, 0], [1, 1]])
    expect(flattenBlocks(slotted).map((e) => [e.path, e.depth])).toEqual([
      [['left', 0], 0],
      [['right', 0], 0],
      [['right', 0, 0], 1],
      [['right', 0, 1], 1],
      [['right', 1], 0],
    ])
  })
})

describe('appendBlock', () => {
  it('appends to content on a legacy slide', () => {
    const { slide, path } = appendBlock(legacy, text('z'), null)!
    expect(path).toEqual([2])
    expect(getBlockAt(slide, path)).toEqual(text('z'))
  })

  it('prefers the selected slot, then the first slot that takes the block', () => {
    expect(appendBlock(slotted, text('z'), ['right', 0])?.path).toEqual(['right', 2])
    expect(appendBlock(slotted, text('z'), null)?.path).toEqual(['left', 1])
    const picture = Slide.parse({
      id: 's',
      layout: 'image-left',
      slots: { image: [{ type: 'image', src: 'a.png' }] },
    })
    const full = switchLayout(slotted, 'quote').slide
    expect(appendBlock(full, { type: 'quote', text: 'q' }, null)?.path[0]).not.toBe('quote')
    expect(appendBlock(picture, text('z'), ['image', 0])?.path).toEqual(['body', 0])
  })
})

const typesIn = (slide: Slide, slot: string) => slide.slots?.[slot]?.map((b) => b.type)
const words = (slide: Slide) =>
  flattenBlocks(slide).flatMap(({ block }) => ('text' in block ? [block.text] : []))

describe('switchLayout', () => {
  it('keeps slots when the new layout has the same names', () => {
    const { slide, notice } = switchLayout(slotted, 'one-third-left')
    expect(slide.slots).toEqual(slotted.slots)
    expect(notice).toBeNull()
  })

  it('carries groups over slot by slot when names differ', () => {
    const { slide, notice } = switchLayout(slotted, 'split-vertical')
    expect(slide.slots).toEqual({ top: slotted.slots?.left, bottom: slotted.slots?.right })
    expect(notice).toBeNull()
  })

  it('splits a single slot by the positional rules of the new layout', () => {
    const body = Slide.parse({
      id: 's',
      slots: { body: [text('a'), { type: 'image', src: 'a.png' }, text('b')] },
    })
    const { slide } = switchLayout(body, 'image-left')
    expect(slide.slots).toEqual({
      image: [{ type: 'image', src: 'a.png' }],
      body: [text('a'), text('b')],
    })
  })

  it('converts legacy content on the way', () => {
    const { slide } = switchLayout(legacy, 'two-col')
    expect(slide.slots).toEqual({ left: [text('a')], right: [card(text('b'), text('c'))] })
    expect(slide.content).toEqual([])
  })

  it('fills required slots with placeholders and says so', () => {
    const { slide, notice } = switchLayout(slotted, 'three-col')
    expect(slide.slots?.left).toEqual([text('a')])
    expect(slide.slots?.center).toHaveLength(1)
    expect(slide.slots?.right).toEqual(slotted.slots?.right)
    expect(notice).toBe('Placeholder blocks were added to "center".')
    // Switching on drops the untouched placeholder again.
    expect(words(switchLayout(slide, 'two-col').slide)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('moves blocks without a matching slot to the last slot that takes them', () => {
    const swot = Slide.parse({
      id: 's',
      layout: 'swot',
      slots: Object.fromEntries(
        ['strengths', 'weaknesses', 'opportunities', 'threats'].map((n) => [n, [text(n)]]),
      ),
    })
    const { slide, notice } = switchLayout(swot, 'q-and-a')
    expect(words(slide)).toEqual(['strengths', 'weaknesses', 'opportunities', 'threats'])
    expect(notice).toBeNull()

    const quotes = Slide.parse({
      id: 's',
      layout: 'content',
      slots: { body: [{ type: 'quote', text: 'one' }, text('x'), { type: 'quote', text: 'two' }] },
    })
    const single = switchLayout(quotes, 'quote').slide
    expect(typesIn(single, 'quote')).toEqual(['quote'])
    expect(words(single).sort()).toEqual(['one', 'two', 'x'])
  })

  it('keeps blocks a layout cannot show, and brings them back', () => {
    const { slide, notice } = switchLayout(slotted, 'title-only')
    expect(slide.slots).toBeUndefined()
    expect(slide.content).toHaveLength(3)
    expect(notice).toMatch(/3 blocks cannot be shown in Title only/)
    expect(words(switchLayout(slide, 'content').slide)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('gives a savable slide for every pair of layouts and loses nothing', () => {
    for (const from of layoutCatalog) {
      const source = Slide.parse(from.example)
      for (const to of layoutCatalog) {
        const { slide } = switchLayout(source, to.name)
        expect(slideProblem(slide), `${from.name} to ${to.name}`).toBeNull()
        const kept = JSON.stringify([slide.slots, slide.content])
        for (const { block, depth } of flattenBlocks(source)) {
          if (depth > 0) continue
          expect(kept, `${from.name} to ${to.name}`).toContain(JSON.stringify(block))
        }
      }
    }
  })

  it('leaves blocks alone on a layout it does not know', () => {
    expect(switchLayout(slotted, 'my-custom').slide.slots).toEqual(slotted.slots)
  })
})

describe('scaffoldSlide', () => {
  it('makes a savable slide without example text for every layout', () => {
    for (const l of layoutCatalog) {
      const slide = scaffoldSlide('new', 'My title', l.name)
      expect(slideProblem(slide), l.name).toBeNull()
      expect(slide).toMatchObject({ id: 'new', title: 'My title', layout: l.name })
      const example = flattenBlocks(Slide.parse(l.example))
      const copied = words(slide).filter((w) => words(Slide.parse(l.example)).includes(w))
      expect(copied, l.name).toEqual([])
      expect(flattenBlocks(slide)).toHaveLength(example.length)
    }
  })

  it('is replaced by the next layout while untouched', () => {
    const next = switchLayout(scaffoldSlide('n', 'T', 'two-col'), 'quad').slide
    expect(next.slots).toEqual(scaffoldSlide('n', 'T', 'quad').slots)
    expect(next.title).toBe('T')
  })

  it('derives ids', () => {
    expect(slugify('Résumé: Q3 & Q4!')).toBe('resume-q3-q4')
    expect(slugify('???')).toBe('slide')
    expect(uniqueId('a', new Set(['a', 'a-2']))).toBe('a-3')
    expect(isValidSlideId('-a')).toBe(false)
  })
})

describe('slot edits', () => {
  it('moves a block, nested or not, to the end of another slot', () => {
    const moved = moveBlockToSlot(slotted, ['right', 0, 1], 'left')!
    expect(moved.path).toEqual(['left', 1])
    expect(moved.slide.slots?.left).toEqual([text('a'), text('c')])
    expect(moved.slide.slots?.right?.[0]).toEqual(card(text('b')))
    expect(moveBlockToSlot(slotted, ['right', 9], 'left')).toBeNull()
  })

  it('offers only slots with room that take the type', () => {
    const picture = switchLayout(slotted, 'image-left').slide
    expect(slotsFor(picture, text('z'))).toEqual(['body'])
    expect(slotsFor(picture, { type: 'image', src: 'b.png' })).toEqual(['body'])
  })

  it('describes slot limits', () => {
    const slot = { name: 's', description: '' }
    expect(slotCountHint({ ...slot, min: 1, max: 3 })).toBe('1 to 3 blocks')
    expect(slotCountHint({ ...slot, min: 1, max: 1 })).toBe('1 block')
    expect(slotCountHint({ ...slot, min: 2 })).toBe('at least 2 blocks')
    expect(slotCountHint({ ...slot, max: 1 })).toBe('up to 1 block')
    expect(slotCountHint(slot)).toBe('')
  })

  it('converts positional content, and only that', () => {
    expect(convertToSlots(legacy)?.slots).toEqual({ body: legacy.content })
    expect(convertToSlots(slotted)).toBeNull()
    expect(convertToSlots({ ...legacy, layout: 'my-custom' })).toBeNull()
  })
})

describe('find and replace', () => {
  const opts = { regex: false, caseSensitive: false }
  it('covers the source line of a slide', () => {
    const sourced = Slide.parse({ id: 's', source: 'Annual report 2024' })
    const all = replaceAllInDeck(new Map([['s', sourced]]), ['s'], '2024', '2025', opts)
    expect(all.get('s')?.source).toBe('Annual report 2025')
  })

  const slide = Slide.parse({
    id: 's',
    slots: { body: [{ type: 'bullets', items: ['red fox', { text: 'red hen', icon: 'bird' }] }] },
  })
  const slides = new Map([['s', slide]])

  it('searches slot blocks and keeps bullet icons when replacing', () => {
    const matches = findInDeck(slides, ['s'], 'red', opts)
    expect(matches.map((m) => m.loc.blockPath)).toEqual([
      ['body', 0],
      ['body', 0],
    ])
    const one = applyReplacement(slide, matches[1]!, 'red', 'blue', opts)
    expect(getBlockAt(one, ['body', 0])).toMatchObject({
      items: ['red fox', { text: 'blue hen', icon: 'bird' }],
    })
    const all = replaceAllInDeck(slides, ['s'], 'red', 'blue', opts).get('s')!
    expect(getBlockAt(all, ['body', 0])).toMatchObject({
      items: ['blue fox', { text: 'blue hen', icon: 'bird' }],
    })
  })

  it('reaches nested bullets and table cells inside slots', () => {
    const rich = Slide.parse({
      id: 's',
      slots: {
        body: [
          { type: 'bullets', items: [{ text: 'top', icon: 'bird', children: ['red leaf'] }] },
          {
            type: 'panel',
            content: [{ type: 'table', columns: ['Red', { label: 'B' }], rows: [['x', 'red']] }],
          },
        ],
      },
    })
    const deck = new Map([['s', rich]])
    const matches = findInDeck(deck, ['s'], 'red', opts)
    expect(matches.map((m) => [m.loc.blockPath, m.loc.field, m.loc.itemPath])).toEqual([
      [['body', 0], 'bullets', [0, 0]],
      [['body', 1, 0], 'columns', [0]],
      [['body', 1, 0], 'cells', [0, 1]],
    ])
    const cell = applyReplacement(rich, matches[2]!, 'red', 'blue', opts)
    expect(getBlockAt(cell, ['body', 1, 0])).toMatchObject({
      columns: ['Red', { label: 'B' }],
      rows: [['x', 'blue']],
    })
    const all = replaceAllInDeck(deck, ['s'], 'red', 'blue', opts).get('s')!
    expect(getBlockAt(all, ['body', 0])).toMatchObject({
      items: [{ text: 'top', icon: 'bird', children: ['blue leaf'] }],
    })
    expect(getBlockAt(all, ['body', 1, 0])).toMatchObject({
      columns: ['blue', { label: 'B' }],
      rows: [['x', 'blue']],
    })
  })

  it('renames chart text together with the highlights that refer to it', () => {
    const chart = Slide.parse({
      id: 's',
      slots: {
        body: [
          {
            type: 'chart',
            kind: 'column',
            title: 'Red sales',
            categories: ['Red', 'Green'],
            series: [{ name: 'Red units', values: [1, 2] }],
            highlight: { category: 'Red', series: 'Red units' },
            annotations: [{ category: 'Red', text: 'Red note' }],
            growth: [{ from: 'Red', to: 'Green', series: 'Red units' }],
            source: 'Red book',
          },
        ],
      },
    })
    const deck = new Map([['s', chart]])
    expect(findInDeck(deck, ['s'], 'red', opts).map((m) => m.loc.field)).toEqual([
      'title',
      'categories',
      'series',
      'annotations',
      'source',
    ])
    const all = Slide.parse(replaceAllInDeck(deck, ['s'], 'red', '$1', opts).get('s'))
    expect(getBlockAt(all, ['body', 0])).toEqual({
      type: 'chart',
      kind: 'column',
      title: '$1 sales',
      categories: ['$1', 'Green'],
      series: [{ name: '$1 units', values: [1, 2] }],
      highlight: { category: '$1', series: '$1 units' },
      annotations: [{ category: '$1', text: '$1 note' }],
      growth: [{ from: '$1', to: 'Green', series: '$1 units' }],
      source: '$1 book',
    })
  })
})
