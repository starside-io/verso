import type { ContentBlock } from '@starside-io/verso-schema'
import { inlineToPlainText } from './inline.js'

export type Density = 'sparse' | 'normal' | 'dense'

// Drawn blocks bring their own scale, so a slide built around one is never
// "sparse" however few words it carries.
const DRAWN = new Set([
  'table',
  'chart',
  'matrix',
  'gantt',
  'driver-tree',
  'svg',
  'html',
  'embed',
  'code',
])
const TEXT_FIELDS = ['text', 'header', 'caption', 'attribution', 'source', 'title'] as const

const SPARSE_MAX = { words: 65, items: 10 }
const DENSE_MIN = { words: 130, items: 22 }

interface Tally {
  words: number
  items: number
  drawn: boolean
}

const count = (blocks: readonly unknown[], tally: Tally): Tally => {
  const addText = (value: unknown) => {
    if (typeof value !== 'string') return
    tally.words += inlineToPlainText(value).split(/\s+/).filter(Boolean).length
  }
  for (const entry of blocks) {
    if (typeof entry === 'string') {
      tally.items++
      addText(entry)
      continue
    }
    if (typeof entry !== 'object' || entry === null) continue
    const block = entry as Record<string, unknown>
    if (DRAWN.has(String(block.type))) {
      tally.drawn = true
      // Markup and code are not prose; tables are counted cell by cell.
      if (Array.isArray(block.rows)) {
        tally.items += block.rows.length
        for (const row of block.rows) if (Array.isArray(row)) row.forEach(addText)
      }
      continue
    }
    tally.items++
    for (const field of TEXT_FIELDS) addText(block[field])
    for (const nested of ['content', 'items', 'children']) {
      const list = block[nested]
      if (Array.isArray(list)) count(list, tally)
    }
  }
  return tally
}

/**
 * How full a slide is, judged from its blocks. Stamped as `data-density` so the
 * type and spacing tokens can respond: sparse slides get larger type, dense
 * slides a tighter setting.
 */
export const slideDensity = (blocks: readonly ContentBlock[]): Density => {
  const { words, items, drawn } = count(blocks, { words: 0, items: 0, drawn: false })
  if (words >= DENSE_MIN.words || items >= DENSE_MIN.items) return 'dense'
  if (!drawn && words <= SPARSE_MAX.words && items <= SPARSE_MAX.items) return 'sparse'
  return 'normal'
}
