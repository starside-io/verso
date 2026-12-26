import type { BulletItem, ContentBlock, Slide } from '@starside-io/verso-schema'

// Where in the deck a match was found. The Inspector consumes blockPath to
// navigate to the right element; the field/itemPath tell us which string to
// rewrite when the user accepts a replacement.
export interface MatchLocation {
  slideId: string
  blockPath: number[] | null // null = slide-level field (title/header/notes/annotation)
  field: SearchableField
  // Position inside a list-like field. bullets: [item] or [item, child, ...].
  // columns: [column]. cells: [row, column].
  itemPath?: number[]
}

export type SearchableField =
  | 'title'
  | 'header'
  | 'notes'
  | 'annotation'
  | 'text' // heading, text, quote, callout, badge
  | 'attribution' // quote
  | 'caption' // image, table
  | 'alt' // image, svg
  | 'source' // code, svg, html
  | 'bullets' // bullets.items
  | 'columns' // table.columns labels
  | 'cells' // table.rows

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

interface TextField {
  field: SearchableField
  value: string
  itemPath?: number[]
}

const bulletFields = (items: BulletItem[], parent: number[]): TextField[] =>
  items.flatMap((item, i) => {
    const itemPath = [...parent, i]
    if (typeof item === 'string') return [{ field: 'bullets' as const, value: item, itemPath }]
    return [
      { field: 'bullets' as const, value: item.text ?? '', itemPath },
      ...bulletFields(item.children ?? [], itemPath),
    ]
  })

const setBulletText = (items: BulletItem[], path: number[], text: string): BulletItem[] => {
  const [head, ...rest] = path
  return items.map((item, i) => {
    if (i !== head) return item
    if (rest.length === 0) return typeof item === 'string' ? text : { ...item, text }
    if (typeof item === 'string') return item
    return { ...item, children: setBulletText(item.children ?? [], rest, text) }
  })
}

type TableColumns = Array<string | { label: string }>

const blockTextFields = (block: ContentBlock): TextField[] => {
  // The custom-block fallback types every field as unknown, so read fields
  // through a loose record and keep only the strings.
  const b = block as unknown as Record<string, any>
  const scalar = (...fields: SearchableField[]): TextField[] =>
    fields
      .filter((f) => typeof b[f] === 'string' && b[f].length > 0)
      .map((f) => ({ field: f, value: b[f] as string }))
  switch (block.type) {
    case 'heading':
    case 'text':
    case 'callout':
    case 'badge':
      return scalar('text')
    case 'quote':
      return scalar('text', 'attribution')
    case 'image':
      return scalar('alt', 'caption')
    case 'code':
    case 'html':
      return scalar('source')
    case 'svg':
      return scalar('alt', 'source')
    case 'bullets':
      return bulletFields((b.items as BulletItem[]) ?? [], [])
    case 'table':
      return [
        ...scalar('caption'),
        ...((b.columns as TableColumns) ?? []).map((c, i) => ({
          field: 'columns' as const,
          value: typeof c === 'string' ? c : c.label,
          itemPath: [i],
        })),
        ...((b.rows as string[][]) ?? []).flatMap((row, r) =>
          row.map((value, c) => ({ field: 'cells' as const, value, itemPath: [r, c] })),
        ),
      ]
    default:
      return []
  }
}

const samePath = (a: number[] | undefined, b: number[] | undefined): boolean =>
  (a ?? []).join('.') === (b ?? []).join('.')

/** Write `text` into one text field of a block and return the new block. */
const setBlockField = (block: ContentBlock, loc: MatchLocation, text: string): ContentBlock => {
  const b = block as unknown as Record<string, any>
  const [i = -1, j = -1] = loc.itemPath ?? []
  if (loc.field === 'bullets') {
    return { ...b, items: setBulletText(b.items, loc.itemPath ?? [], text) } as ContentBlock
  }
  if (loc.field === 'columns') {
    const columns = (b.columns as TableColumns).map((c, n) =>
      n !== i ? c : typeof c === 'string' ? text : { ...c, label: text },
    )
    return { ...b, columns } as ContentBlock
  }
  if (loc.field === 'cells') {
    const rows = (b.rows as string[][]).map((row, r) =>
      r !== i ? row : row.map((cell, c) => (c === j ? text : cell)),
    )
    return { ...b, rows } as ContentBlock
  }
  return { ...b, [loc.field]: text } as ContentBlock
}

const walk = (
  blocks: ContentBlock[],
  parentPath: number[],
  visit: (b: ContentBlock, path: number[]) => void,
) => {
  blocks.forEach((b, i) => {
    const path = [...parentPath, i]
    visit(b, path)
    if (
      (b.type === 'card' || b.type === 'panel') &&
      Array.isArray((b as { content?: ContentBlock[] }).content)
    ) {
      walk((b as { content: ContentBlock[] }).content, path, visit)
    }
  })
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
    // Recursive walk through content blocks.
    walk(slide.content, [], (block, path) => {
      for (const f of blockTextFields(block)) {
        out.push(
          ...collectMatchesIn(re, f.value, {
            slideId: id,
            blockPath: path,
            field: f.field,
            itemPath: f.itemPath,
          }),
        )
      }
    })
  }
  return out
}

const replaceField = (loc: MatchLocation, newValue: string, slide: Slide): Slide => {
  if (loc.blockPath === null) {
    return { ...slide, [loc.field]: newValue }
  }
  const newSlide: Slide = { ...slide, content: [...slide.content] }
  let parentArr = newSlide.content
  for (let i = 0; i < loc.blockPath.length - 1; i++) {
    const idx = loc.blockPath[i]!
    const next = parentArr[idx] as ContentBlock & { content?: ContentBlock[] }
    if (!next || !Array.isArray(next.content)) return slide
    const cloned = { ...next, content: [...(next.content ?? [])] }
    parentArr[idx] = cloned as ContentBlock
    parentArr = cloned.content!
  }
  const leafIdx = loc.blockPath[loc.blockPath.length - 1]!
  const leaf = parentArr[leafIdx] as ContentBlock | undefined
  if (!leaf) return slide
  parentArr[leafIdx] = setBlockField(leaf, loc, newValue)
  return newSlide
}

const fieldValue = (slide: Slide, loc: MatchLocation): string | null => {
  if (loc.blockPath === null) {
    const v = slide[loc.field as keyof Slide]
    return typeof v === 'string' ? v : null
  }
  let cur: ContentBlock | undefined
  let arr: ContentBlock[] = slide.content
  for (let i = 0; i < loc.blockPath.length; i++) {
    cur = arr[loc.blockPath[i]!]
    if (!cur) return null
    if (i < loc.blockPath.length - 1) {
      const inner = (cur as { content?: ContentBlock[] }).content
      if (!Array.isArray(inner)) return null
      arr = inner
    }
  }
  if (!cur) return null
  return (
    blockTextFields(cur).find((f) => f.field === loc.field && samePath(f.itemPath, loc.itemPath))
      ?.value ?? null
  )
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
    walk(next.content, [], (block, path) => {
      for (const f of blockTextFields(block)) {
        re.lastIndex = 0
        if (re.test(f.value)) {
          blockMatches.push({
            slideId: id,
            blockPath: path,
            field: f.field,
            itemPath: f.itemPath,
          })
        }
      }
    })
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
