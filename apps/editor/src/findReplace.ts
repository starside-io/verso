import type { BlockPath } from '@starside-io/verso-runtime'
import type {
  BulletItem,
  BulletsBlock,
  CodeBlock,
  ContentBlock,
  ImageBlock,
  QuoteBlock,
  Slide,
  TextBlock,
} from '@starside-io/verso-schema'
import { flattenBlocks, getBlockAt, replaceBlockAt } from './blockTree'

// Where in the deck a match was found. The Inspector consumes blockPath to
// navigate to the right element; the field/itemIndex tell us which string to
// rewrite when the user accepts a replacement.
export interface MatchLocation {
  slideId: string
  blockPath: BlockPath | null // null = slide-level field (title/header/notes/annotation)
  field: SearchableField
  itemIndex?: number // only set when field === 'bullets'
}

export type SearchableField =
  | 'title'
  | 'header'
  | 'notes'
  | 'annotation'
  | 'text' // heading, text, quote, callout, badge
  | 'attribution' // quote
  | 'caption' // image
  | 'alt' // image
  | 'source' // code
  | 'bullets' // bullets.items[itemIndex]

export interface Match {
  loc: MatchLocation
  /** Full value of the field where the match was found. For preview rendering. */
  value: string
  /** Match start offset within `value`. */
  start: number
  /** Match end offset within `value` (exclusive). */
  end: number
}

const SLIDE_TEXT_FIELDS: Array<keyof Slide & SearchableField> = [
  'title',
  'header',
  'notes',
  'annotation',
]

const bulletText = (item: BulletItem): string => (typeof item === 'string' ? item : item.text)

// ContentBlock includes a catch-all custom block, so `type` alone does not
// narrow the union; the casts state what the switch already established.
const blockTextFields = (
  b: ContentBlock,
): Array<{ field: SearchableField; value: string; itemIndex?: number }> => {
  switch (b.type) {
    case 'heading':
    case 'text':
    case 'callout':
    case 'badge':
      return [{ field: 'text', value: (b as TextBlock).text }]
    case 'quote': {
      const { text, attribution } = b as QuoteBlock
      return [
        { field: 'text', value: text },
        ...(attribution ? [{ field: 'attribution' as const, value: attribution }] : []),
      ]
    }
    case 'image': {
      const { alt, caption } = b as ImageBlock
      return [
        ...(alt ? [{ field: 'alt' as const, value: alt }] : []),
        ...(caption ? [{ field: 'caption' as const, value: caption }] : []),
      ]
    }
    case 'code':
      return [{ field: 'source', value: (b as CodeBlock).source }]
    case 'bullets':
      return (b as BulletsBlock).items.map((item, i) => ({
        field: 'bullets' as const,
        value: bulletText(item),
        itemIndex: i,
      }))
    default:
      return []
  }
}

const buildRegex = (
  query: string,
  opts: { regex: boolean; caseSensitive: boolean },
): RegExp | null => {
  if (!query) return null
  const flags = opts.caseSensitive ? 'g' : 'gi'
  try {
    return new RegExp(opts.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags)
  } catch {
    return null
  }
}

const collectMatchesIn = (re: RegExp, value: string, base: Omit<MatchLocation, never>): Match[] => {
  const out: Match[] = []
  // Reset lastIndex so reusing the regex across fields is safe.
  re.lastIndex = 0
  let m = re.exec(value)
  while (m !== null) {
    out.push({ loc: { ...base }, value, start: m.index, end: m.index + m[0].length })
    if (m[0].length === 0) re.lastIndex += 1 // avoid infinite loop on zero-width
    m = re.exec(value)
  }
  return out
}

export const findInDeck = (
  slides: Map<string, Slide>,
  order: string[],
  query: string,
  opts: { regex: boolean; caseSensitive: boolean },
): Match[] => {
  const re = buildRegex(query, opts)
  if (!re) return []
  const out: Match[] = []
  for (const id of order) {
    const slide = slides.get(id)
    if (!slide) continue
    // Slide-level scalar fields.
    for (const field of SLIDE_TEXT_FIELDS) {
      const v = slide[field]
      if (typeof v === 'string' && v.length > 0) {
        out.push(...collectMatchesIn(re, v, { slideId: id, blockPath: null, field }))
      }
    }
    for (const { block, path } of flattenBlocks(slide)) {
      for (const f of blockTextFields(block)) {
        out.push(
          ...collectMatchesIn(re, f.value, {
            slideId: id,
            blockPath: path,
            field: f.field,
            itemIndex: f.itemIndex,
          }),
        )
      }
    }
  }
  return out
}

const replaceField = (loc: MatchLocation, newValue: string, slide: Slide): Slide => {
  if (loc.blockPath === null) {
    return { ...slide, [loc.field]: newValue }
  }
  const block = getBlockAt(slide, loc.blockPath)
  if (!block) return slide
  if (loc.field === 'bullets' && block.type === 'bullets') {
    const items = (block as BulletsBlock).items.map((item, i) => {
      if (i !== loc.itemIndex) return item
      return typeof item === 'string' ? newValue : { ...item, text: newValue }
    })
    return replaceBlockAt(slide, loc.blockPath, { ...block, items } as ContentBlock)
  }
  return replaceBlockAt(slide, loc.blockPath, { ...block, [loc.field]: newValue } as ContentBlock)
}

const fieldValue = (slide: Slide, loc: MatchLocation): string | null => {
  if (loc.blockPath === null) {
    const v = slide[loc.field as keyof Slide]
    return typeof v === 'string' ? v : null
  }
  const block = getBlockAt(slide, loc.blockPath)
  if (!block) return null
  const field = blockTextFields(block).find(
    (f) => f.field === loc.field && f.itemIndex === loc.itemIndex,
  )
  return field?.value ?? null
}

/** Apply a single replacement at `match` and return the updated slide. */
export const applyReplacement = (
  slide: Slide,
  match: Match,
  query: string,
  replacement: string,
  opts: { regex: boolean; caseSensitive: boolean },
): Slide => {
  const re = buildRegex(query, opts)
  if (!re) return slide
  const cur = fieldValue(slide, match.loc)
  if (typeof cur !== 'string') return slide
  // Re-find the FIRST match at-or-after `match.start` in the current value.
  // The field may have shifted since the original scan, so we recompute.
  re.lastIndex = 0
  let m = re.exec(cur)
  while (m !== null) {
    if (m.index >= match.start) {
      const next = cur.slice(0, m.index) + replacement + cur.slice(m.index + m[0].length)
      return replaceField(match.loc, next, slide)
    }
    if (m[0].length === 0) re.lastIndex += 1
    m = re.exec(cur)
  }
  return slide
}

/**
 * Apply every match across the deck. Returns the patched slides keyed by id.
 * Slides not affected are not in the map.
 */
export const replaceAllInDeck = (
  slides: Map<string, Slide>,
  order: string[],
  query: string,
  replacement: string,
  opts: { regex: boolean; caseSensitive: boolean },
): Map<string, Slide> => {
  const re = buildRegex(query, opts)
  const out = new Map<string, Slide>()
  if (!re) return out
  for (const id of order) {
    const slide = slides.get(id)
    if (!slide) continue
    let next = slide
    let mutated = false
    // Slide-level fields.
    for (const field of SLIDE_TEXT_FIELDS) {
      const v = next[field]
      if (typeof v !== 'string' || v.length === 0) continue
      re.lastIndex = 0
      const replaced = v.replace(re, replacement)
      if (replaced !== v) {
        next = { ...next, [field]: replaced }
        mutated = true
      }
    }
    // Walk + replace blocks. We mutate a cloned copy in place by using
    // replaceField for each match collected fresh from `next`.
    const blockMatches: MatchLocation[] = []
    for (const { block, path } of flattenBlocks(next)) {
      for (const f of blockTextFields(block)) {
        re.lastIndex = 0
        if (re.test(f.value)) {
          blockMatches.push({
            slideId: id,
            blockPath: path,
            field: f.field,
            itemIndex: f.itemIndex,
          })
        }
      }
    }
    for (const loc of blockMatches) {
      const cur = fieldValue(next, loc)
      if (typeof cur !== 'string') continue
      re.lastIndex = 0
      const replaced = cur.replace(re, replacement)
      if (replaced !== cur) {
        next = replaceField(loc, replaced, next)
        mutated = true
      }
    }
    if (mutated) out.set(id, next)
  }
  return out
}
