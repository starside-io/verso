import type { BlockPath } from '@starside-io/verso-runtime'
import type { BulletItem, ChartBlock, ContentBlock, Slide } from '@starside-io/verso-schema'
import { flattenBlocks, getBlockAt, replaceBlockAt } from './blockTree'

// Where in the deck a match was found. The Inspector consumes blockPath to
// navigate to the right element; the field/itemPath tell us which string to
// rewrite when the user accepts a replacement.
export interface MatchLocation {
  slideId: string
  blockPath: BlockPath | null // null = slide-level field (title, header, notes, annotation, source)
  field: SearchableField
  // Position inside a list-like field. bullets: [item] or [item, child, ...].
  // columns: [column]. cells: [row, column]. Chart lists: [index].
  itemPath?: number[]
}

export type SearchableField =
  | 'title' // slide, chart, embed
  | 'header' // slide, card
  | 'notes'
  | 'annotation'
  | 'text' // heading, text, quote, callout, badge
  | 'attribution' // quote
  | 'caption' // image, table
  | 'alt' // image, svg
  | 'source' // slide, code, svg, html, chart
  | 'fallback_text' // embed
  | 'bullets' // bullets.items
  | 'columns' // table.columns labels
  | 'cells' // table.rows
  | 'categories' // chart.categories
  | 'series' // chart.series names
  | 'points' // chart.points labels
  | 'annotations' // chart.annotations texts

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
  'source',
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
    case 'card':
    case 'panel':
      return scalar('header')
    case 'embed':
      return scalar('title', 'fallback_text')
    case 'chart': {
      const chart = block as ChartBlock
      const list = (field: SearchableField, values: (string | undefined)[] = []): TextField[] =>
        values.flatMap((value, i) => (value ? [{ field, value, itemPath: [i] }] : []))
      return [
        ...scalar('title'),
        ...list('categories', chart.categories),
        ...list(
          'series',
          chart.series?.map((s) => s.name),
        ),
        ...list(
          'points',
          chart.points?.map((p) => p.label),
        ),
        ...list(
          'annotations',
          chart.annotations?.map((a) => a.text),
        ),
        ...scalar('source'),
      ]
    }
    default:
      return []
  }
}

const replaceAt = <T>(list: T[] | undefined, index: number, update: (item: T) => T): T[] =>
  (list ?? []).map((item, i) => (i === index ? update(item) : item))

/**
 * Write one entry of a chart's text lists. Highlights, annotations, the
 * forecast and growth refer to categories, series and points by name, so a rename carries over to them.
 */
const setChartText = (chart: ChartBlock, loc: MatchLocation, text: string): ChartBlock => {
  const i = loc.itemPath?.[0] ?? -1
  const renamed = (from: string | undefined, v: string | string[] | undefined) =>
    Array.isArray(v) ? v.map((n) => (n === from ? text : n)) : v === from ? text : v
  const renameCategory = (from: string | undefined): Partial<ChartBlock> => ({
    ...(chart.highlight?.category !== undefined
      ? {
          highlight: { ...chart.highlight, category: renamed(from, chart.highlight.category) },
        }
      : {}),
    ...(chart.annotations
      ? {
          annotations: chart.annotations.map((a) =>
            a.category === from ? { ...a, category: text } : a,
          ),
        }
      : {}),
    ...(chart.forecast_from !== undefined && chart.forecast_from === from
      ? { forecast_from: text }
      : {}),
    ...(chart.growth
      ? {
          growth: chart.growth.map((g) => ({
            ...g,
            from: g.from === from ? text : g.from,
            to: g.to === from ? text : g.to,
          })),
        }
      : {}),
  })
  switch (loc.field) {
    case 'categories':
      return {
        ...chart,
        categories: replaceAt(chart.categories, i, () => text),
        ...renameCategory(chart.categories?.[i]),
      }
    case 'points':
      return {
        ...chart,
        points: replaceAt(chart.points, i, (p) => ({ ...p, label: text })),
        ...renameCategory(chart.points?.[i]?.label),
      }
    case 'series':
      return {
        ...chart,
        series: replaceAt(chart.series, i, (s) => ({ ...s, name: text })),
        ...(chart.highlight?.series !== undefined
          ? {
              highlight: {
                ...chart.highlight,
                series: renamed(chart.series?.[i]?.name, chart.highlight.series),
              },
            }
          : {}),
        ...(chart.growth
          ? {
              growth: chart.growth.map((g) =>
                g.series !== undefined && g.series === chart.series?.[i]?.name
                  ? { ...g, series: text }
                  : g,
              ),
            }
          : {}),
      }
    default:
      return {
        ...chart,
        annotations: replaceAt(chart.annotations, i, (a) => ({ ...a, text })),
      }
  }
}

const samePath = (a: number[] | undefined, b: number[] | undefined): boolean =>
  (a ?? []).join('.') === (b ?? []).join('.')

/** Write `text` into one text field of a block and return the new block. */
const setBlockField = (block: ContentBlock, loc: MatchLocation, text: string): ContentBlock => {
  if (block.type === 'chart' && loc.itemPath) return setChartText(block as ChartBlock, loc, text)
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
            itemPath: f.itemPath,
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
  return block ? replaceBlockAt(slide, loc.blockPath, setBlockField(block, loc, newValue)) : slide
}

const fieldValue = (slide: Slide, loc: MatchLocation): string | null => {
  if (loc.blockPath === null) {
    const v = slide[loc.field as keyof Slide]
    return typeof v === 'string' ? v : null
  }
  const block = getBlockAt(slide, loc.blockPath)
  if (!block) return null
  const field = blockTextFields(block).find(
    (f) => f.field === loc.field && samePath(f.itemPath, loc.itemPath),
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
  // As a function, so "$" in the replacement (prices) is plain text, the same as
  // for a single replacement.
  const rewrite = () => replacement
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
      const replaced = v.replace(re, rewrite)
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
            itemPath: f.itemPath,
          })
        }
      }
    }
    for (const loc of blockMatches) {
      const cur = fieldValue(next, loc)
      if (typeof cur !== 'string') continue
      re.lastIndex = 0
      const replaced = cur.replace(re, rewrite)
      if (replaced !== cur) {
        next = replaceField(loc, replaced, next)
        mutated = true
      }
    }
    if (mutated) out.set(id, next)
  }
  return out
}
