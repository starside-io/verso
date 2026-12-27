import { z } from 'zod'
import { BaseBlock } from './base.js'
import { Tone } from './style.js'

export const CHART_KINDS = [
  'bar',
  'column',
  'stacked-bar',
  'stacked-column',
  'line',
  'area',
  'donut',
  'waterfall',
  'scatter',
] as const
export type ChartKind = (typeof CHART_KINDS)[number]

export const CHART_ASPECTS = ['16:9', '4:3', '1:1', '21:9'] as const
export type ChartAspect = (typeof CHART_ASPECTS)[number]

// Either a shorthand string or explicit parts. The shorthand splits a leading
// currency symbol into a prefix: "$M" renders $12M, "%" renders 12%, "users"
// renders 12 users. Object parts are used verbatim. `decimals` pins precision
// when the automatic choice (at most one decimal) is too coarse.
export const ChartUnit = z.union([
  z.string(),
  z
    .object({
      prefix: z.string().optional(),
      suffix: z.string().optional(),
      decimals: z.number().int().min(0).max(4).optional(),
    })
    .strict(),
])
export type ChartUnit = z.infer<typeof ChartUnit>

// A value is a number, null for a missing observation, or (waterfall only)
// the string "total" for a column that shows the running total so far.
export const ChartValue = z.union([z.number(), z.null(), z.literal('total')], {
  errorMap: () => ({
    message: 'chart values must be numbers, null (missing), or "total" (waterfall only)',
  }),
})
export type ChartValue = z.infer<typeof ChartValue>

export const ChartSeries = z
  .object({
    name: z.string().default(''),
    values: z.array(ChartValue).min(1, 'a chart series needs at least one value'),
    tone: Tone.optional(),
  })
  .strict()
export type ChartSeries = z.infer<typeof ChartSeries>

export const ChartPoint = z
  .object({
    x: z.number(),
    y: z.number(),
    label: z.string().optional(),
    size: z.number().positive().optional(),
  })
  .strict()
export type ChartPoint = z.infer<typeof ChartPoint>

export const ChartAxis = z
  .object({
    min: z.number().nullable().optional(),
    max: z.number().nullable().optional(),
    show: z.boolean().optional(),
    gridlines: z.boolean().optional(),
    label: z.string().optional(),
    unit: ChartUnit.optional(),
  })
  .strict()
export type ChartAxis = z.infer<typeof ChartAxis>

export const ChartGrowth = z
  .object({
    from: z.coerce.string(),
    to: z.coerce.string(),
    label: z.string().optional(),
    // Which series, when there are several and none is highlighted.
    series: z.string().optional(),
  })
  .strict()
export type ChartGrowth = z.infer<typeof ChartGrowth>

// Array first: coercing would otherwise flatten it into one string.
const OneOrMany = z.union([z.array(z.coerce.string()).min(1), z.coerce.string()])

const ChartBlockShape = BaseBlock.extend({
  type: z.literal('chart'),
  kind: z.enum(CHART_KINDS),
  title: z.string().optional(),
  // Coerced so that years can be written as bare numbers.
  categories: z.array(z.coerce.string()).optional(),
  series: z.array(ChartSeries).optional(),
  // Scatter only.
  points: z.array(ChartPoint).optional(),
  // Waterfall only: indexes of columns whose value is an absolute total
  // instead of a delta.
  totals: z.array(z.number().int().nonnegative()).optional(),
  // Waterfall only. Steps are neutral until the author says which direction is
  // good news: a rise in profit is, a rise in cost is not.
  favorable: z.enum(['increase', 'decrease']).optional(),
  // Waterfall only: the color of single bars, by category. Beats everything else.
  tones: z.record(z.string(), Tone).optional(),
  unit: ChartUnit.optional(),
  value_labels: z.boolean().optional(),
  legend: z.enum(['auto', 'none', 'top', 'right']).optional(),
  // Everything outside the highlight turns neutral grey. For scatter charts
  // `category` refers to point labels.
  highlight: z
    .object({ category: OneOrMany.optional(), series: OneOrMany.optional() })
    .strict()
    .optional(),
  annotations: z
    .array(z.object({ category: z.coerce.string(), text: z.string() }).strict())
    .optional(),
  y_axis: ChartAxis.optional(),
  // A target, budget or break-even level: a dashed line across the plot, on the
  // value axis. Use it instead of a series that repeats one number. The value is
  // printed after the label, unless the label already contains it.
  reference_lines: z
    .array(
      z.object({ value: z.number(), label: z.string().optional(), tone: Tone.optional() }).strict(),
    )
    .max(3)
    .optional(),
  // The first category that is a forecast. Marks from there on render lighter
  // (dashed on line charts) behind a thin divider, and their names get an "F".
  forecast_from: z.coerce.string().optional(),
  // Change between two categories, drawn as a bracket above the plot. Without a
  // label it says the percent change, or the CAGR when both categories are
  // years at least two apart.
  growth: z.array(ChartGrowth).max(3).optional(),
  // The full axis on scatter charts. Everywhere else the axis holds the
  // categories: `label` names them, and `show: false` hides them under upright
  // charts. They are hidden without it when `label_width` is set and the next
  // block is a table with the same names as column labels.
  x_axis: ChartAxis.optional(),
  sort: z.enum(['none', 'asc', 'desc']).optional(),
  // The tallest shape the chart may take. It always spans its column, so where
  // the height runs out it gets flatter, not narrower.
  aspect: z.enum(CHART_ASPECTS).optional(),
  // Room kept free to the left of the plot, for a chart above a table with the
  // same categories: the width of the first column of that table, such as "30%".
  label_width: z.string().optional(),
  source: z.string().optional(),
})

type Shape = z.infer<typeof ChartBlockShape>

const list = (v: string | string[] | undefined): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v]

const quoted = (names: string[]): string => names.map((n) => `"${n}"`).join(', ')

/** Kinds with the names of their categories in a row under the plot. */
const HIDES_CATEGORIES: ReadonlySet<ChartKind> = new Set([
  'column',
  'stacked-column',
  'line',
  'area',
  'waterfall',
])

const SORTABLE: ReadonlySet<ChartKind> = new Set([
  'bar',
  'column',
  'stacked-bar',
  'stacked-column',
  'donut',
])
const ZERO_BASED: ReadonlySet<ChartKind> = new Set([
  'bar',
  'column',
  'stacked-bar',
  'stacked-column',
  'area',
  'waterfall',
])

const REFERENCED: ReadonlySet<ChartKind> = new Set([
  'bar',
  'column',
  'stacked-bar',
  'stacked-column',
  'line',
  'area',
])

const FORECASTABLE = REFERENCED

const LABEL_WIDTH: ReadonlySet<ChartKind> = new Set(['column', 'stacked-column'])

const GROWING: ReadonlySet<ChartKind> = new Set(['column', 'stacked-column', 'line', 'area'])

const isStackedChart = (c: { kind: ChartKind; series?: unknown[] }): boolean =>
  c.kind.startsWith('stacked') || (c.kind === 'area' && (c.series?.length ?? 0) > 1)

/**
 * The series a growth bracket measures: the one it names, the only one, or the
 * only highlighted one. "stack" is the stack total. Undefined when ambiguous.
 */
export const growthSeries = (
  c: Pick<Shape, 'kind' | 'series' | 'highlight'>,
  g: ChartGrowth,
): number | 'stack' | undefined => {
  const names = (c.series ?? []).map((s) => s.name)
  if (g.series !== undefined) {
    const at = names.indexOf(g.series)
    return at < 0 ? undefined : at
  }
  if (isStackedChart(c)) return 'stack'
  if (names.length === 1) return 0
  const lit = list(c.highlight?.series)
  return lit.length === 1 ? names.indexOf(lit[0] as string) : undefined
}

const kinds = (set: ReadonlySet<ChartKind>): string => quoted([...set])

const checkChart = (c: Shape, ctx: z.RefinementCtx): void => {
  const fail = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path, message })

  if (c.sort && c.sort !== 'none' && !SORTABLE.has(c.kind)) {
    fail(['sort'], `"sort" is not supported by ${c.kind} charts: their order carries meaning`)
  }
  if (c.totals && c.kind !== 'waterfall') {
    fail(['totals'], `"totals" only applies to waterfall charts, not ${c.kind}`)
  }
  if (c.favorable && c.kind !== 'waterfall') {
    fail(['favorable'], `"favorable" only applies to waterfall charts, not ${c.kind}`)
  }
  if (c.tones && c.kind !== 'waterfall') {
    fail(
      ['tones'],
      `"tones" only applies to waterfall charts, not ${c.kind}. Set "tone" on a series or use "highlight"`,
    )
  }
  if (c.label_width !== undefined && !LABEL_WIDTH.has(c.kind)) {
    fail(
      ['label_width'],
      `${c.kind} charts do not support "label_width", use ${kinds(LABEL_WIDTH)}`,
    )
  }
  if (c.annotations?.length && c.kind === 'donut') {
    fail(['annotations'], 'donut charts do not support annotations, use "highlight" instead')
  }

  if (c.reference_lines?.length && !REFERENCED.has(c.kind)) {
    fail(['reference_lines'], `${c.kind} charts do not support "reference_lines"`)
  }
  if (c.forecast_from !== undefined && !FORECASTABLE.has(c.kind)) {
    fail(
      ['forecast_from'],
      `${c.kind} charts do not support "forecast_from", use one of: ${kinds(FORECASTABLE)}`,
    )
  }
  if (c.growth?.length && !GROWING.has(c.kind)) {
    fail(['growth'], `${c.kind} charts do not support "growth", use one of: ${kinds(GROWING)}`)
  }

  const checkNames = (
    path: (string | number)[],
    wanted: string[],
    known: string[],
    noun: string,
  ) => {
    for (const name of wanted) {
      if (!known.includes(name)) {
        fail(path, `unknown ${noun} "${name}", expected one of: ${quoted(known)}`)
      }
    }
  }

  if (c.kind === 'scatter') {
    if (!c.points?.length) {
      fail(['points'], 'scatter charts need "points": [{ "x": 1, "y": 2, "label": "A" }]')
      return
    }
    if (c.series?.length) fail(['series'], 'scatter charts use "points", not "series"')
    const labels = c.points.flatMap((p) => (p.label ? [p.label] : []))
    checkNames(['highlight', 'category'], list(c.highlight?.category), labels, 'point label')
    if (c.highlight?.series) {
      fail(['highlight', 'series'], 'scatter charts highlight by "category" (a point label)')
    }
    c.annotations?.forEach((a, i) =>
      checkNames(['annotations', i, 'category'], [a.category], labels, 'point label'),
    )
    checkAxis(
      'x_axis',
      c.x_axis,
      c.points.map((p) => p.x),
      fail,
    )
    checkAxis(
      'y_axis',
      c.y_axis,
      c.points.map((p) => p.y),
      fail,
    )
    return
  }

  if (c.points) fail(['points'], `"points" only applies to scatter charts, not ${c.kind}`)
  for (const key of Object.keys(c.x_axis ?? {})) {
    if (key === 'label' && c.kind !== 'donut') continue
    if (key === 'show' && HIDES_CATEGORIES.has(c.kind)) continue
    fail(
      ['x_axis', key],
      c.kind === 'donut'
        ? 'donut charts have no axes, name the slices in "categories"'
        : `"x_axis.${key}" does not apply to ${c.kind} charts. On ${c.kind} charts the x axis holds the categories: name it with "x_axis": { "label": "..." }, and scale the values with "y_axis"`,
    )
  }
  const categories = c.categories ?? []
  const series = c.series ?? []
  if (!categories.length) {
    fail(['categories'], `${c.kind} charts need at least one entry in "categories"`)
  }
  if (!series.length) fail(['series'], `${c.kind} charts need at least one entry in "series"`)
  if (!categories.length || !series.length) return

  let aligned = true
  series.forEach((s, i) => {
    if (s.values.length !== categories.length) {
      aligned = false
      fail(
        ['series', i, 'values'],
        `series "${s.name || i + 1}" has ${s.values.length} values but there are ${categories.length} categories`,
      )
    }
    if (c.kind !== 'waterfall' && s.values.includes('total')) {
      aligned = false
      fail(['series', i, 'values'], '"total" is only allowed in waterfall charts')
    }
  })
  if (new Set(categories).size !== categories.length) {
    fail(['categories'], 'categories must be unique')
  }
  if (series.length > 1) {
    const names = series.map((s) => s.name)
    if (names.some((n) => !n))
      fail(['series'], 'every series needs a "name" when there are several')
    else if (new Set(names).size !== names.length) fail(['series'], 'series names must be unique')
  }
  if ((c.kind === 'donut' || c.kind === 'waterfall') && series.length > 1) {
    fail(['series'], `${c.kind} charts take exactly one series, got ${series.length}`)
    return
  }

  checkNames(['highlight', 'category'], list(c.highlight?.category), categories, 'category')
  checkNames(
    ['highlight', 'series'],
    list(c.highlight?.series),
    series.map((s) => s.name),
    'series',
  )
  c.annotations?.forEach((a, i) =>
    checkNames(['annotations', i, 'category'], [a.category], categories, 'category'),
  )
  checkNames(['tones'], Object.keys(c.tones ?? {}), categories, 'category')
  if (c.forecast_from !== undefined && FORECASTABLE.has(c.kind)) {
    checkNames(['forecast_from'], [c.forecast_from], categories, 'category')
    if (c.forecast_from === categories[0]) {
      fail(
        ['forecast_from'],
        `"forecast_from" is the first category, so nothing is left as actuals. Name the first forecast period, for example "${categories[1] ?? categories[0]}"`,
      )
    }
    if (c.sort && c.sort !== 'none') {
      fail(['sort'], '"sort" would mix actuals and forecasts, remove it or "forecast_from"')
    }
  }
  if (!aligned) return
  if (GROWING.has(c.kind)) checkGrowth(c, categories, series, fail)

  const numbers = series.flatMap((s) => s.values.filter((v): v is number => typeof v === 'number'))
  if (!numbers.length && c.kind !== 'waterfall') {
    fail(['series'], 'the chart has no numeric values to plot')
    return
  }
  const stacked = c.kind.startsWith('stacked') || (c.kind === 'area' && series.length > 1)
  if ((stacked || c.kind === 'donut') && numbers.some((n) => n < 0)) {
    fail(
      ['series'],
      `${c.kind} charts cannot show negative values, use "column", "bar" or "waterfall"`,
    )
  }
  if (c.kind === 'donut' && !numbers.some((n) => n > 0)) {
    fail(['series'], 'donut charts need at least one positive value')
  }

  if (c.kind === 'waterfall') {
    checkWaterfall(c, categories, series[0] as ChartSeries, fail)
    return
  }
  if (ZERO_BASED.has(c.kind) && (c.y_axis?.min ?? 0) > 0) {
    fail(
      ['y_axis', 'min'],
      `${c.kind} charts must start at zero, otherwise lengths mislead. Use a line chart instead`,
    )
    return
  }
  const extents = stacked
    ? categories.map((_, ci) =>
        series.reduce((sum, s) => sum + ((s.values[ci] as number | null) ?? 0), 0),
      )
    : numbers
  checkAxis('y_axis', c.y_axis, extents, fail)
}

type Fail = (path: (string | number)[], message: string) => void

const checkAxis = (key: string, axis: ChartAxis | undefined, data: number[], fail: Fail) => {
  const lo = Math.min(...data)
  const hi = Math.max(...data)
  if (axis?.max != null && axis.max < hi) {
    fail([key, 'max'], `${key}.max (${axis.max}) is below the largest value (${hi})`)
  }
  if (axis?.min != null && axis.min > lo) {
    fail([key, 'min'], `${key}.min (${axis.min}) is above the smallest value (${lo})`)
  }
}

const checkGrowth = (c: Shape, categories: string[], series: ChartSeries[], fail: Fail) => {
  c.growth?.forEach((g, i) => {
    const unknown = [g.from, g.to].filter((name) => !categories.includes(name))
    if (unknown.length) {
      fail(
        ['growth', i, categories.includes(g.from) ? 'to' : 'from'],
        `unknown category ${quoted(unknown)}, expected one of: ${quoted(categories)}`,
      )
      return
    }
    if (categories.indexOf(g.from) >= categories.indexOf(g.to)) {
      fail(['growth', i], `growth has to run forward: "${g.from}" does not come before "${g.to}"`)
      return
    }
    const which = growthSeries(c, g)
    if (which === undefined) {
      fail(
        ['growth', i, 'series'],
        `say which series the growth is about, with "series" set to one of: ${quoted(series.map((s) => s.name))}`,
      )
      return
    }
    for (const name of [g.from, g.to]) {
      const at = categories.indexOf(name)
      const own = which === 'stack' ? series : [series[which] as ChartSeries]
      const known = own.filter((s) => typeof s.values[at] === 'number')
      if (!known.length) fail(['growth', i], `there is no value at "${name}" to measure from`)
      else if (g.label === undefined && name === g.from) {
        const sum = known.reduce((t, s) => t + (s.values[at] as number), 0)
        if (sum <= 0) {
          fail(
            ['growth', i, 'label'],
            `growth from ${sum} at "${name}" has no percentage, write a "label" instead`,
          )
        }
      }
    }
  })
}

const checkWaterfall = (c: Shape, categories: string[], series: ChartSeries, fail: Fail) => {
  c.totals?.forEach((t, i) => {
    if (t >= categories.length) {
      fail(
        ['totals', i],
        `totals index ${t} is out of range, there are ${categories.length} columns`,
      )
    }
  })
  if (c.y_axis?.min != null || c.y_axis?.max != null) {
    fail(['y_axis'], 'waterfall charts scale automatically, remove y_axis.min and y_axis.max')
  }
  // Stated totals have to match the deltas (with room for rounding): a bridge
  // that does not add up is the fastest way to lose an audience.
  const scale = Math.max(...series.values.map((v) => (typeof v === 'number' ? Math.abs(v) : 0)), 0)
  if (scale === 0) {
    fail(['series', 0, 'values'], 'waterfall charts need at least one non-zero value')
    return
  }
  let level = 0
  series.values.forEach((v, i) => {
    if (typeof v !== 'number') return
    if (!c.totals?.includes(i)) {
      level += v
      return
    }
    if (i > 0 && Math.abs(v - level) > scale * 0.015) {
      const sum = Number(level.toPrecision(6))
      fail(
        ['series', 0, 'values', i],
        `waterfall total "${categories[i]}" is ${v} but the steps before it add up to ${sum}`,
      )
    }
    level = v
  })
}

export const ChartBlock = ChartBlockShape.superRefine(checkChart)
export type ChartBlock = z.infer<typeof ChartBlock>
