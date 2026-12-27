import { ChartBlock, type ChartKind, growthSeries } from '@starside-io/verso-schema'
import { sentence } from './chartGrid'

// Form state for a chart's reference lines, forecast and growth brackets. Rows
// are kept as typed; the block only changes when the schema accepts all of them.

const COMPARABLE: ChartKind[] = ['bar', 'column', 'stacked-bar', 'stacked-column', 'line', 'area']

/** The kinds that can show each extra. A test keeps this in step with the schema. */
export const EXTRA_KINDS = {
  reference_lines: COMPARABLE,
  forecast_from: COMPARABLE,
  growth: ['column', 'stacked-column', 'line', 'area'],
} satisfies Partial<Record<keyof ChartBlock, ChartKind[]>>

export const MAX_ROWS = 3

export interface LineRow {
  value: string
  label: string
  tone: string
}

export interface GrowthRow {
  from: string
  to: string
  label: string
  series: string
}

export interface ExtraRows {
  reference_lines: LineRow[]
  growth: GrowthRow[]
}
export type ExtraKey = keyof ExtraRows

export const toRows = <K extends ExtraKey>(block: ChartBlock, key: K): ExtraRows[K] => {
  const rows: ExtraRows = {
    reference_lines: (block.reference_lines ?? []).map(({ value, label = '', tone = '' }) => ({
      value: String(value),
      label,
      tone,
    })),
    growth: (block.growth ?? []).map(({ from, to, label = '', series = '' }) => ({
      from,
      to,
      label,
      series,
    })),
  }
  return rows[key]
}

const filled = (fields: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== ''))

export interface RowProblem {
  /** The row it is about, or null for the chart as a whole. */
  row: number | null
  message: string
}

/** Put the rows into the chart, or say which row is wrong and why. */
export const applyRows = <K extends ExtraKey>(
  block: ChartBlock,
  key: K,
  rows: ExtraRows[K],
): { block: ChartBlock } | { problems: RowProblem[] } => {
  const values = (rows as (LineRow | GrowthRow)[]).map((row) => {
    if (!('value' in row)) return { from: row.from, to: row.to, ...filled({ ...row }) }
    const { value, ...rest } = row
    return { value: value.trim() === '' ? Number.NaN : Number(value), ...filled(rest) }
  })
  const missing = values.flatMap((v, row): RowProblem[] =>
    'value' in v && Number.isNaN(v.value) ? [{ row, message: 'Enter a number.' }] : [],
  )
  if (missing.length > 0) return { problems: missing }

  const next = { ...block, [key]: values }
  if (values.length === 0) delete next[key]
  const parsed = ChartBlock.safeParse(next)
  if (parsed.success) return { block: next as ChartBlock }
  return {
    problems: parsed.error.issues.map(({ path, message }) => ({
      row: path[0] === key && typeof path[1] === 'number' ? path[1] : null,
      message: sentence(message),
    })),
  }
}

/** A first reference line somewhere sensible: halfway up the plotted values. */
export const newLineRow = (block: ChartBlock): LineRow => {
  const series = block.series ?? []
  const stacked = block.kind.startsWith('stacked') || (block.kind === 'area' && series.length > 1)
  const numbers = (values: unknown[]) => values.filter((v): v is number => typeof v === 'number')
  const plotted = stacked
    ? (block.categories ?? []).map((_, i) =>
        numbers(series.map((s) => s.values[i])).reduce((sum, v) => sum + v, 0),
      )
    : series.flatMap((s) => numbers(s.values))
  const mean = plotted.reduce((sum, v) => sum + v, 0) / (plotted.length || 1)
  return { value: String(Number(mean.toPrecision(2))), label: '', tone: '' }
}

/** A first bracket: from the first category to the last. */
export const newGrowthRow = (block: ChartBlock): GrowthRow => {
  const categories = block.categories ?? []
  const row = { from: categories[0] ?? '', to: categories.at(-1) ?? '', label: '' }
  const ambiguous = growthSeries(block, row) === undefined
  return { ...row, series: ambiguous ? (block.series?.[0]?.name ?? '') : '' }
}

/** Categories a forecast can start at. The first one has to stay an actual. */
export const forecastOptions = (block: ChartBlock): string[] => (block.categories ?? []).slice(1)

/** Start the forecast at a category, or end it. Sorting would mix the two parts. */
export const setForecast = (block: ChartBlock, from: string): ChartBlock => {
  const { forecast_from: _old, ...rest } = block
  if (!from) return rest
  const { sort: _sort, ...unsorted } = rest
  return { ...unsorted, forecast_from: from }
}
