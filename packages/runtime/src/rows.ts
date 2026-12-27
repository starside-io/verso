// Lines up the rows of sibling columns that hold the same kind of content.
//
// Text wraps differently in each column, so the second bullet of one may start
// lower than the second bullet of the next. When the columns are built alike
// (the same block types in the same order), every row gets the height of its
// tallest neighbour. Columns that differ are left alone: there is no row to share.

/** The cells of one container that may stand next to each other. */
const CELLS =
  '.verso-cols > *, .verso-tiles > .verso-tile, .verso-roadmap > .verso-roadmap-col, .verso-process > .verso-process-step, .verso-timeline:not([data-alternate]) .verso-timeline-flag'
/** Blocks that take the height they are given, so they have no row height. */
const ELASTIC = new Set(['chart', 'image', 'embed', 'svg'])
/** Kinds of a column's headings: blocks, card headers and the labels of a layout. */
const HEADING = /^(heading|card|panel)$|header|label|num/
/** Pixels a row may be off. An outlined card starts its text a border lower. */
const TOLERANCE = 3
/** Empty lines a row may gain. More reads as a hole, not as a row. */
const MAX_EMPTY_LINES = 3.2
/** `headings` stops at the first block that is no heading. */
export type RowDepth = 'all' | 'headings'
const MARK = 'data-row-fill'

interface Part {
  kind: string
  /** Where it starts, for the final check. */
  el: HTMLElement
  /** Bullets or table rows, each a row of its own. */
  items: HTMLElement[]
  /** False when the block stretches: its height follows from the rows around it. */
  rigid: boolean
}

const children = (el: Element): HTMLElement[] =>
  (Array.from(el.children) as HTMLElement[]).filter((c) => c.offsetHeight > 0)

/** What a cell holds, top to bottom, with cards and panels opened up. */
const partsOf = (cell: Element): Part[] =>
  children(cell).flatMap((el): Part[] => {
    if (el.matches('.verso-flow, .verso-card, .verso-panel, .verso-process-body')) {
      return partsOf(el)
    }
    if (!el.matches('.verso-block')) return [{ kind: el.className, el, items: [], rigid: true }]
    const kind = el.dataset.block ?? ''
    if (kind === 'card' || kind === 'panel') {
      return [{ kind, el, items: [], rigid: false }, ...partsOf(el)]
    }
    const items =
      kind === 'bullets'
        ? el.querySelectorAll<HTMLElement>('.verso-bullets > li')
        : kind === 'table'
          ? el.querySelectorAll<HTMLElement>('tr')
          : []
    const rigid = !ELASTIC.has(kind) && Number(getComputedStyle(el).flexGrow) === 0
    return [{ kind, el, items: Array.from(items), rigid }]
  })

const pad = (el: HTMLElement, by: number, height: number): void => {
  el.setAttribute(MARK, '')
  // Padding keeps the text at the top and a rule under it on the shared line. A
  // table row has none, and treats its height as a minimum.
  if (el.tagName === 'TR') el.style.height = `${height}px`
  else {
    const own = Number.parseFloat(getComputedStyle(el).paddingBottom) || 0
    el.style.paddingBottom = `${own + by}px`
  }
}

/** Undo `alignRows` inside `root`. */
export const releaseRows = (root: Element): void => {
  for (const el of root.querySelectorAll<HTMLElement>(`[${MARK}]`)) {
    el.style.removeProperty('padding-bottom')
    el.style.removeProperty('height')
    el.removeAttribute(MARK)
  }
}

const alignCells = (cells: readonly HTMLElement[], unit: number, depth: RowDepth): void => {
  const columns = cells.map(partsOf)
  const [first, ...rest] = columns as [Part[], ...Part[][]]
  const shape = (parts: readonly Part[]) => parts.map((p) => p.kind).join('|')
  if (first.length === 0 || rest.some((c) => shape(c) !== shape(first))) return

  /** One row. False when it would open a hole in a column. */
  const level = (row: readonly HTMLElement[], isLast: boolean): boolean => {
    const heights = row.map((el) => el.getBoundingClientRect().height / unit)
    const tallest = Math.max(...heights)
    const missing = heights.map((h) => tallest - h)
    const isHole = row.some((el, i) => {
      const line = Number.parseFloat(getComputedStyle(el).lineHeight)
      return line > 0 && (missing[i] as number) > line * MAX_EMPTY_LINES
    })
    if (isHole && !isLast) return false
    row.forEach((el, i) => {
      if ((missing[i] as number) >= 0.5) pad(el, missing[i] as number, tallest)
    })
    return true
  }

  // Under a drawing even the last row counts: it decides where the drawing ends.
  const elastic = first.some((p) => ELASTIC.has(p.kind))
  // Rows go top down. After a hole the columns part ways, and what is above it
  // stays aligned.
  const rows: HTMLElement[][] = []
  const run = (): void => {
    for (let i = 0; i < first.length; i++) {
      const parts = columns.map((c) => c[i] as Part)
      if (depth === 'headings' && !HEADING.test(parts[0]?.kind ?? '')) return
      const isLast = i === first.length - 1 || elastic
      const els = parts.map((p) => p.el)
      rows.push(els)
      const count = Math.max(...parts.map((p) => p.items.length))
      for (let k = 0; k < count; k++) {
        const items = parts.flatMap((p) => p.items[k] ?? [])
        rows.push(items)
        if (!level(items, isLast && k === count - 1)) return
      }
      if (parts.every((p) => p.rigid) && !level(els, isLast)) return
    }
  }
  run()

  // Columns set to the middle or stretched by a layout may still disagree.
  const isLevel = (row: readonly Element[]): boolean => {
    const tops = row.map((el) => el.getBoundingClientRect().top / unit)
    return Math.max(...tops) - Math.min(...tops) < TOLERANCE
  }
  if (!rows.every(isLevel)) for (const cell of cells) releaseRows(cell)
}

/**
 * Line up what sits side by side in `slide`. `unit` is the scale of the stage.
 * Expects a slide without aligned rows: see `releaseRows`.
 */
export const alignRows = (slide: HTMLElement, unit: number, depth: RowDepth = 'all'): void => {
  const groups = new Map<Element, HTMLElement[][]>()
  for (const cell of slide.querySelectorAll<HTMLElement>(CELLS)) {
    const container = cell.closest('.verso-timeline') ?? (cell.parentElement as Element)
    const rows = groups.get(container) ?? []
    groups.set(container, rows)
    const top = cell.getBoundingClientRect().top
    const row = rows.find(
      ([other]) => Math.abs((other as Element).getBoundingClientRect().top - top) < unit,
    )
    if (row) row.push(cell)
    else rows.push([cell])
  }
  for (const rows of groups.values()) {
    for (const cells of rows) if (cells.length > 1) alignCells(cells, unit, depth)
  }
}
