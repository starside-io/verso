import { ChartBlock, growthSeries } from '@starside-io/verso-schema'

type Kind = ChartBlock['kind']
type ChartData = Pick<ChartBlock, 'categories' | 'series' | 'points'>

// Text form of chart data for the inspector. Cells with a comma or a quote are
// quoted the way spreadsheets do it.
const cell = (v: string): string => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

const splitRow = (row: string): string[] => {
  // Rows pasted from a spreadsheet are separated by tabs.
  if (row.includes('\t')) return row.split('\t').map((c) => c.trim())
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < row.length; i++) {
    const ch = row[i]
    if (quoted) {
      if (ch === '"' && row[i + 1] === '"') {
        current += '"'
        i++
      } else if (ch === '"') quoted = false
      else current += ch
    } else if (ch === '"' && !current.trim()) {
      current = ''
      quoted = true
    } else if (ch === ',') {
      cells.push(current.trim())
      current = ''
    } else current += ch
  }
  cells.push(current.trim())
  return cells
}

export const chartToGrid = (block: ChartBlock): string => {
  if (block.kind === 'scatter') {
    return (block.points ?? [])
      .map((p) => [cell(p.label ?? ''), p.x, p.y, ...(p.size ? [p.size] : [])].join(', '))
      .join('\n')
  }
  const rows = [(block.categories ?? []).map(cell).join(', ')]
  for (const s of block.series ?? []) {
    rows.push([cell(s.name ?? ''), ...s.values.map((v) => v ?? '')].join(', '))
  }
  return rows.join('\n')
}

/**
 * Parse the grid. The result spells out every data key, with undefined for the
 * ones that do not belong to `kind`, so switching kinds leaves nothing behind.
 */
export const gridToChart = (text: string, kind: Kind): { data: ChartData } | { error: string } => {
  const rows = text.split('\n').filter((r) => r.trim())
  if (kind === 'scatter') {
    const points: NonNullable<ChartBlock['points']> = []
    for (const row of rows) {
      const [label = '', ...rest] = splitRow(row)
      const [x, y, size] = rest.map(Number)
      if (rest.length < 2 || [x, y].some((v) => v === undefined || Number.isNaN(v))) {
        return { error: `"${row.trim()}" needs a label, an x and a y.` }
      }
      points.push({
        x: x as number,
        y: y as number,
        ...(label ? { label } : {}),
        ...(size && size > 0 ? { size } : {}),
      })
    }
    if (!points.length) return { error: 'Add at least one point.' }
    return { data: { points, categories: undefined, series: undefined } }
  }
  const [head, ...body] = rows
  if (!head || !body.length) return { error: 'Add a line of categories and at least one series.' }
  const categories = splitRow(head)
  // A pasted table has a corner cell above the series names. Typed rows only
  // count as such when that cell is empty, or a missing value would eat a category.
  const hasCorner = categories[0] === '' || head.includes('\t')
  if (hasCorner && body.every((row) => splitRow(row).length === categories.length)) {
    categories.shift()
  }
  const series: NonNullable<ChartBlock['series']> = []
  for (const row of body) {
    const [name = '', ...cells] = splitRow(row)
    if (cells.length !== categories.length) {
      return {
        error: `"${name}" has ${cells.length} values but there are ${categories.length} categories.`,
      }
    }
    const values: (number | null | 'total')[] = []
    for (const c of cells) {
      if (c === '') values.push(null)
      else if (c === 'total' && kind === 'waterfall') values.push('total')
      else if (Number.isNaN(Number(c))) return { error: `"${c}" is not a number.` }
      else values.push(Number(c))
    }
    series.push({ name, values })
  }
  return { data: { categories, series, points: undefined } }
}

/**
 * Old name to new name, for categories or series that were renamed in place.
 * Anything but a one to one rename (a removed column, a reorder) maps nothing.
 */
const renames = (before: string[] = [], after: string[] = []): Map<string, string> => {
  const out = new Map<string, string>()
  if (before.length !== after.length) return out
  before.forEach((name, i) => {
    const next = after[i] as string
    if (name !== next && !after.includes(name) && !before.includes(next)) out.set(name, next)
  })
  return out
}

/**
 * Carry highlights, notes, forecast and growth over to renamed categories and
 * series. Only when the values stayed the same: otherwise it is other data.
 */
const followRenames = (next: ChartBlock, previous: ChartBlock): ChartBlock => {
  const values = (c: ChartBlock) => JSON.stringify(c.series?.map((s) => s.values))
  if (values(next) !== values(previous)) return next
  const names = (c: ChartBlock) => c.series?.map((s) => s.name)
  const categories = renames(previous.categories, next.categories)
  const series = renames(names(previous), names(next))
  if (categories.size === 0 && series.size === 0) return next
  const category = (name: string) => categories.get(name) ?? name
  const one = (name: string) => series.get(name) ?? name
  const each = <T extends string | string[] | undefined>(v: T, map: (n: string) => string) =>
    Array.isArray(v) ? v.map(map) : typeof v === 'string' ? map(v) : undefined
  const out = { ...next }
  if (out.highlight) {
    out.highlight = {
      category: each(out.highlight.category, category),
      series: each(out.highlight.series, one),
    }
  }
  if (out.forecast_from !== undefined) out.forecast_from = category(out.forecast_from)
  out.annotations = out.annotations?.map((a) => ({ ...a, category: category(a.category) }))
  out.growth = out.growth?.map((g) => ({
    ...g,
    from: category(g.from),
    to: category(g.to),
    ...(g.series === undefined ? {} : { series: one(g.series) }),
  }))
  return out
}

/** Remove reference lines, forecast and growth that the chart can no longer draw. */
const dropImpossible = (chart: ChartBlock): ChartBlock => {
  const out = { ...chart }
  // A second series makes it unclear which one a bracket measures.
  const [first] = out.series ?? []
  out.growth = out.growth?.map((g) =>
    g.series === undefined && first?.name && growthSeries(out, g) === undefined
      ? { ...g, series: first.name }
      : g,
  )
  const parsed = ChartBlock.safeParse(out)
  if (parsed.success) return out
  const paths = parsed.error.issues.map((i) => i.path)
  if (paths.some(([key]) => key === 'reference_lines')) out.reference_lines = undefined
  if (paths.some(([key]) => key === 'forecast_from')) out.forecast_from = undefined
  const growth = paths.filter(([key]) => key === 'growth').map(([, i]) => i)
  const left = growth.includes(undefined as never)
    ? []
    : out.growth?.filter((_, i) => !growth.includes(i))
  out.growth = left?.length ? left : undefined
  return out
}

/**
 * Drop or repair whatever new data or a new kind made invalid, so an edit in
 * the inspector never leaves a chart that cannot be drawn.
 */
const reconcile = (next: ChartBlock, previous: ChartBlock): ChartBlock => {
  const out = { ...followRenames(next, previous) }
  const names = new Set(
    out.kind === 'scatter'
      ? (out.points ?? []).flatMap((p) => (p.label ? [p.label] : []))
      : (out.categories ?? []),
  )
  const seriesNames = new Set((out.series ?? []).map((s) => s.name))
  const keep = (v: string | string[] | undefined, known: Set<string>) => {
    const list = (Array.isArray(v) ? v : v === undefined ? [] : [v]).filter((n) => known.has(n))
    return list.length > 1 ? list : list[0]
  }
  const category = keep(out.highlight?.category, names)
  const series = keep(out.highlight?.series, seriesNames)
  out.highlight =
    category || series
      ? { ...(category ? { category } : {}), ...(series ? { series } : {}) }
      : undefined
  const notes = out.annotations?.filter((a) => names.has(a.category))
  out.annotations = notes?.length && out.kind !== 'donut' ? notes : undefined
  const tones = new Map((previous.series ?? []).map((s) => [s.name, s.tone]))
  out.series = out.series?.map((s) => {
    const tone = s.tone ?? tones.get(s.name)
    return tone ? { ...s, tone } : s
  })
  if (out.kind !== 'waterfall') {
    out.totals = undefined
    out.favorable = undefined
    out.tones = undefined
  } else {
    out.totals = out.totals?.filter((t) => t < (out.categories?.length ?? 0))
    const barTones = Object.entries(out.tones ?? {}).filter(([name]) => names.has(name))
    out.tones = barTones.length ? Object.fromEntries(barTones) : undefined
  }
  if (out.kind !== 'column' && out.kind !== 'stacked-column') out.label_width = undefined
  // With categories along the x axis, a name is all it can have, and a switch
  // where the categories stand under the plot.
  if (out.kind !== 'scatter') {
    const label = out.kind === 'donut' ? undefined : out.x_axis?.label
    const upright = !['donut', 'bar', 'stacked-bar'].includes(out.kind)
    const show = upright ? out.x_axis?.show : undefined
    out.x_axis =
      label || show !== undefined
        ? { ...(label ? { label } : {}), ...(show !== undefined ? { show } : {}) }
        : undefined
  }
  if (['line', 'area', 'waterfall', 'scatter'].includes(out.kind)) out.sort = undefined
  const kept = dropImpossible(out)
  for (const key of Object.keys(kept) as (keyof ChartBlock)[]) {
    if (kept[key] === undefined) delete kept[key]
  }
  return kept
}

export const sentence = (text: string): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`

export const applyGrid = (
  block: ChartBlock,
  text: string,
): { block: ChartBlock } | { error: string } => {
  const parsed = gridToChart(text, block.kind)
  if ('error' in parsed) return parsed
  const next = ChartBlock.safeParse(reconcile({ ...block, ...parsed.data }, block))
  if (!next.success) return { error: sentence(next.error.issues[0]?.message ?? 'invalid data') }
  return { block: next.data }
}

const SAMPLE = {
  points: [
    { x: 1, y: 2, label: 'A' },
    { x: 3, y: 5, label: 'B' },
  ],
  categories: ['A', 'B', 'C'],
  series: [{ name: 'Series', values: [12, 18, 31] }],
}

/** Change the chart kind, carrying the data over wherever it still fits. */
export const switchKind = (block: ChartBlock, kind: Kind): ChartBlock => {
  const next = { ...block, kind }
  // Axis limits rarely survive a different kind; visibility does.
  if (next.y_axis) next.y_axis = { ...next.y_axis, min: undefined, max: undefined }
  if (kind === 'scatter') {
    if (!next.points) next.points = SAMPLE.points
    next.categories = undefined
    next.series = undefined
  } else {
    next.points = undefined
    if (!next.series?.length || !next.categories?.length) {
      next.categories = SAMPLE.categories
      next.series = SAMPLE.series
    }
    if (kind === 'donut' || kind === 'waterfall') next.series = next.series.slice(0, 1)
    if (kind !== 'waterfall') {
      next.series = next.series.map((s) => ({
        ...s,
        values: s.values.map((v) => (v === 'total' ? null : v)),
      }))
    }
  }
  return reconcile(next, block)
}
