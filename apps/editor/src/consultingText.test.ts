import { describe, expect, it } from 'vitest'
import { formatItems, parseItems, parsePosition } from './consultingText'

describe('matrix items as text', () => {
  it('round-trips', () => {
    const items = [
      { label: 'Close | four', x: 0.3, y: 0.9, highlight: true },
      { label: 'Automate', x: 0, y: 1 },
    ]
    expect(parseItems(formatItems(items))).toEqual(items)
  })

  it('keeps half-written lines valid', () => {
    expect(parseItems('New')).toEqual([{ label: 'New', x: 0.5, y: 0.5 }])
    expect(parseItems('New | 7 | -1')).toEqual([{ label: 'New', x: 1, y: 0 }])
  })
})

describe('gantt positions', () => {
  it('prefers a column label over a number', () => {
    expect(parsePosition('1.5', ['Q1'])).toBe(1.5)
    expect(parsePosition('2027', ['2026', '2027'])).toBe('2027')
    expect(parsePosition(' Q1 ', ['Q1'])).toBe('Q1')
  })
})
