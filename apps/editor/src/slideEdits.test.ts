import { type ContentBlock, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { flattenBlocks, getBlockAt, moveBlockAt, removeBlockAt, replaceBlockAt } from './blockTree'
import { applyReplacement, findInDeck, replaceAllInDeck } from './findReplace'
import { appendBlock, slideProblem, switchLayout } from './slots'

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
    const { slide, path } = appendBlock(legacy, text('z'), null)
    expect(path).toEqual([2])
    expect(getBlockAt(slide, path)).toEqual(text('z'))
  })

  it('prefers the selected slot, then the first slot that takes the block', () => {
    expect(appendBlock(slotted, text('z'), ['right', 0]).path).toEqual(['right', 2])
    expect(appendBlock(slotted, text('z'), null).path).toEqual(['left', 1])
    const picture = Slide.parse({
      id: 's',
      layout: 'image-left',
      slots: { image: [{ type: 'image', src: 'a.png' }] },
    })
    expect(appendBlock(picture, text('z'), ['image', 0]).path).toEqual(['body', 0])
  })
})

describe('switchLayout', () => {
  it('keeps slots when the new layout has the same names', () => {
    const next = switchLayout(slotted, 'one-third-left')
    expect(next.slots).toEqual(slotted.slots)
    expect(slideProblem(next)).toBeNull()
  })

  it('lays blocks out again when names differ, and loses none', () => {
    const asContent = switchLayout(slotted, 'content')
    expect(asContent.slots).toEqual({ body: [text('a'), card(text('b'), text('c')), text('d')] })
    const titleOnly = switchLayout(slotted, 'title-only')
    expect(titleOnly.slots).toBeUndefined()
    expect(titleOnly.content).toHaveLength(3)
  })

  it('reports why a layout does not fit', () => {
    expect(slideProblem(switchLayout(slotted, 'quad'))).toMatch(/slot "cells".*at least 4/)
    expect(slideProblem(switchLayout(slotted, 'my-custom'))).toBeNull()
  })
})

describe('find and replace', () => {
  const opts = { regex: false, caseSensitive: false }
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
})
