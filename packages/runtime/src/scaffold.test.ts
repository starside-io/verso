import { describe, expect, it } from 'vitest'
import { defineLayout } from './define.js'
import { scaffoldSlide } from './scaffold.js'

const example = {
  id: 'pair',
  title: 'Sample',
  header: 'Example header',
  layout: 'pair',
  slots: { left: [{ type: 'text', text: 'L' }], right: [{ type: 'text', text: 'R' }] },
}
const pair = defineLayout({
  name: 'pair',
  meta: {
    label: 'Pair',
    category: 'Test',
    description: 'd',
    whenToUse: 'w',
    usesTitle: true,
    usesHeader: true,
    slots: [],
    example,
  },
  render: () => '',
})

describe('scaffoldSlide', () => {
  it('starts from the example with its own id and title', () => {
    const slide = scaffoldSlide('next-steps', 'pair', pair)
    expect(slide).toEqual({ ...example, id: 'next-steps', title: 'Next Steps' })
    expect(slide.slots).not.toBe(example.slots)
  })

  it('keeps the structure and drops the example text with placeholders', () => {
    const slide = scaffoldSlide('next-steps', 'pair', pair, { title: 'Mine', placeholders: true })
    const text = { type: 'text', text: 'Add text here.' }
    expect(slide).toEqual({
      id: 'next-steps',
      title: 'Mine',
      layout: 'pair',
      slots: { left: [text], right: [text] },
    })
  })

  it('falls back to one text block without metadata', () => {
    expect(scaffoldSlide('x', 'custom')).toEqual({
      id: 'x',
      title: 'X',
      layout: 'custom',
      content: [{ type: 'text', text: 'Edit this slide.' }],
    })
  })
})
