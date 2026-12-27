import type { BlockPath } from '@starside-io/verso-runtime'
import { type ContentBlock, Slide } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { dropProblem, keyboardTarget, moveBlock, targetOnRow } from './blockMove'
import { flattenBlocks, getBlockAt } from './blockTree'

const text = (value: string) => ({ type: 'text', text: value }) as ContentBlock
const card = (...content: ContentBlock[]) => ({ type: 'card', content }) as ContentBlock
const slide = (raw: object): Slide => Slide.parse({ id: 's', layout: 'two-col', ...raw })

/** Slots and nesting at a glance: `left:0 a`, `left:1 card`, `left:1.0 b`. */
const outline = (s: Slide): string[] =>
  flattenBlocks(s).map(({ block, path: [slot, ...rest] }) => {
    const name = block.type === 'text' ? (block as { text: string }).text : block.type
    return `${slot}:${rest.join('.')} ${name}`
  })

const move = (s: Slide, from: BlockPath, parent: BlockPath, index: number) => {
  const moved = moveBlock(s, from, { parent, index })
  // The returned address always points at the block that moved.
  if (moved) expect(getBlockAt(moved.slide, moved.path)).toEqual(getBlockAt(s, from))
  return moved && { path: moved.path, outline: outline(moved.slide) }
}

const deck = slide({
  slots: { left: [text('a'), card(text('b'), text('c')), text('d')], right: [text('e')] },
})

describe('moveBlock', () => {
  it('reorders within a list, in both directions', () => {
    expect(move(deck, ['left', 0], ['left'], 3)).toEqual({
      path: ['left', 2],
      outline: ['left:0 card', 'left:0.0 b', 'left:0.1 c', 'left:1 d', 'left:2 a', 'right:0 e'],
    })
    expect(move(deck, ['left', 2], ['left'], 0)?.path).toEqual(['left', 0])
  })

  it('does nothing when the block would stay where it is', () => {
    expect(move(deck, ['left', 0], ['left'], 0)).toBeNull()
    expect(move(deck, ['left', 0], ['left'], 1)).toBeNull()
  })

  it('moves between slots, dropping the slot it empties', () => {
    const moved = moveBlock(deck, ['right', 0], { parent: ['left'], index: 1 })
    expect(moved?.path).toEqual(['left', 1])
    expect(Object.keys(moved!.slide.slots!)).toEqual(['left'])
  })

  it('moves into a card that shifts because the block left the list above it', () => {
    expect(move(deck, ['left', 0], ['left', 1], 1)).toEqual({
      path: ['left', 0, 1],
      outline: ['left:0 card', 'left:0.0 b', 'left:0.1 a', 'left:0.2 c', 'left:1 d', 'right:0 e'],
    })
    expect(move(deck, ['left', 2], ['left', 1], 0)?.path).toEqual(['left', 1, 0])
    expect(move(deck, ['right', 0], ['left', 1], 2)?.path).toEqual(['left', 1, 2])
  })

  it('moves out of a card, within positional content too', () => {
    const flat = slide({ content: [text('a'), card(text('b'))] })
    const moved = moveBlock(flat, [1, 0], { parent: [], index: 1 })
    expect(moved?.path).toEqual([1])
    expect(moved?.slide.content).toEqual([text('a'), text('b'), card()])
  })

  it('leaves the original slide alone', () => {
    const before = structuredClone(deck)
    move(deck, ['left', 1, 0], ['right'], 0)
    expect(deck).toEqual(before)
  })
})

describe('dropProblem', () => {
  const problem = (s: Slide, from: BlockPath, parent: BlockPath) =>
    dropProblem(s, from, { parent, index: 0 })

  it('refuses a block inside itself', () => {
    const nested = slide({ slots: { left: [card(card())], right: [] } })
    expect(problem(nested, ['left', 0], ['left', 0])).toMatch(/inside itself/)
    expect(problem(nested, ['left', 0], ['left', 0, 0])).toMatch(/inside itself/)
    expect(moveBlock(nested, ['left', 0], { parent: ['left', 0], index: 0 })).toBeNull()
  })

  it('refuses types and counts the slot does not take, and says why', () => {
    const image = { type: 'image', src: 'a.png' } as ContentBlock
    const picture = slide({
      layout: 'image-left',
      slots: { image: [image], body: [text('a'), image] },
    })
    expect(problem(picture, ['body', 0], ['image'])).toBe(
      '"image" takes only image blocks, not text.',
    )
    expect(problem(picture, ['body', 1], ['image'])).toBe('"image" is full. It takes 1 block.')
    expect(problem(picture, ['image', 0], ['body'])).toBeNull()
    // Reordering inside a full slot adds nothing to it.
    expect(problem(picture, ['image', 0], ['image'])).toBeNull()
  })

  it('takes blocks out of "Not shown", never back into it', () => {
    const s = slide({ slots: { left: [text('a')] }, content: [text('x')] })
    expect(problem(s, [0], ['right'])).toBeNull()
    expect(problem(s, ['left', 0], [])).toMatch(/in a slot/)
  })

  it('refuses undeclared slots, unless the layout is not known here', () => {
    const slots = { left: [text('a')], typo: [text('b')] }
    expect(problem(slide({ slots }), ['left', 0], ['typo'])).toMatch(/no slot "typo"/)
    expect(problem(slide({ layout: 'mine', slots }), ['left', 0], ['typo'])).toBeNull()
  })
})

describe('keyboardTarget', () => {
  const press = (from: BlockPath, key: Parameters<typeof keyboardTarget>[2]) => {
    const target = keyboardTarget(deck, from, key)
    return target && move(deck, from, target.parent, target.index)?.path
  }

  it('moves up and down, and stops at the ends', () => {
    expect(press(['left', 1], 'up')).toEqual(['left', 0])
    expect(press(['left', 1], 'down')).toEqual(['left', 2])
    expect(press(['left', 0], 'up')).toBeNull()
    expect(press(['left', 1, 1], 'down')).toBeNull()
  })

  it('goes into the card above and back out', () => {
    expect(press(['left', 2], 'in')).toEqual(['left', 1, 2])
    expect(press(['left', 1], 'in')).toBeNull()
    expect(press(['left', 1, 0], 'out')).toEqual(['left', 2])
    expect(press(['left', 0], 'out')).toBeNull()
  })
})

describe('targetOnRow', () => {
  it('splits a plain row in two and a card in three', () => {
    expect(targetOnRow(deck, ['left', 0], 0.2)).toEqual({ parent: ['left'], index: 0 })
    expect(targetOnRow(deck, ['left', 0], 0.8)).toEqual({ parent: ['left'], index: 1 })
    expect(targetOnRow(deck, ['left', 1], 0.1)).toEqual({ parent: ['left'], index: 1 })
    expect(targetOnRow(deck, ['left', 1], 0.5)).toEqual({ parent: ['left', 1], index: 2 })
    expect(targetOnRow(deck, ['left', 1], 0.9)).toEqual({ parent: ['left', 1], index: 0 })
  })

  it('goes after an empty card from its bottom edge', () => {
    const empty = slide({ content: [card()] })
    expect(targetOnRow(empty, [0], 0.9)).toEqual({ parent: [], index: 1 })
  })
})
