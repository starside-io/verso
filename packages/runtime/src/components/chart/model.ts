import type { ChartBlock } from '@starside-io/verso-schema'
import { type Format, makeFormat } from './format.js'
import type { Paint, Palette } from './paint.js'

export interface Series {
  name: string
  values: (number | null)[]
  tone?: NonNullable<ChartBlock['series']>[number]['tone']
}

export interface ChartModel {
  block: ChartBlock
  /** Viewport of the variant being drawn. */
  width: number
  height: number
  /** True when the author asked for an exact aspect ratio. */
  fixed: boolean
  /** Least insets, so that the plots of charts side by side line up. */
  reserve: Insets
  /** False when a table under the chart already names the categories. */
  showCategories: boolean
  categories: string[]
  series: Series[]
  format: Format
  palette: Palette
  showLabels: boolean
  /** Paint for one mark, with highlight and tone applied. */
  paint: (seriesIndex: number, category?: string) => Paint
  /** Paint for a legend entry. */
  seriesPaint: (seriesIndex: number) => Paint
  isLit: (seriesIndex: number, category?: string) => boolean
  hasHighlight: boolean
  noteFor: (category: string) => string | undefined
  /** Notes take the color of the mark they are about: brand color or plain ink. */
  noteInk: (category: string) => string | undefined
  /** Index of the first forecast category, or the category count without any. */
  forecastFrom: number
}

/** Height above and below the plot: legends, names of lines, category names. */
export interface Insets {
  top: number
  bottom: number
  /** Size of the value labels, where the plot next door should share it. */
  labels?: number
}

export interface Drawing {
  body: string
  height: number
  /** What the plot left free for its own needs. Known for bars and columns. */
  insets?: Insets
}

export const asList = (v: string | string[] | undefined): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v]

export const totalAt = (series: readonly Series[], i: number): number =>
  series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0)

/** Categories in the order they are drawn, with every series aligned. */
export const sorted = (block: ChartBlock) => {
  const categories = block.categories ?? []
  const series: Series[] = (block.series ?? []).map((s) => ({
    name: s.name ?? '',
    tone: s.tone,
    values: s.values.map((v) => (typeof v === 'number' ? v : null)),
  }))
  if (!block.sort || block.sort === 'none') return { categories, series }
  const sign = block.sort === 'asc' ? 1 : -1
  const order = categories
    .map((_, i) => i)
    .sort((a, b) => sign * (totalAt(series, a) - totalAt(series, b)) || a - b)
  return {
    categories: order.map((i) => categories[i] as string),
    series: series.map((s) => ({ ...s, values: order.map((i) => s.values[i] ?? null) })),
  }
}

const isStacked = (block: ChartBlock): boolean =>
  block.kind.startsWith('stacked') || (block.kind === 'area' && (block.series?.length ?? 0) > 1)

export const makeModel = (
  block: ChartBlock,
  palette: Palette,
  size: { width: number; height: number; fixed: boolean; reserve?: Insets },
  showCategories = true,
): ChartModel => {
  const { categories, series } = sorted(block)
  const stacked = isStacked(block)
  const numbers = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  if (stacked) numbers.push(...categories.map((_, i) => totalAt(series, i)))

  const litSeries = asList(block.highlight?.series)
  const litCategories = asList(block.highlight?.category)
  const hasHighlight = litSeries.length + litCategories.length > 0
  const isLit = (si: number, category?: string): boolean =>
    (!litSeries.length || litSeries.includes(series[si]?.name ?? '')) &&
    (!litCategories.length || category === undefined || litCategories.includes(category))

  const base = (si: number): Paint => {
    const tone = series[si]?.tone
    if (tone) return palette.tone(tone)
    return stacked ? palette.compose(si) : palette.compare(si)
  }
  const forecastAt = block.forecast_from ? categories.indexOf(block.forecast_from) : -1
  const lit = (si: number): Paint => {
    if (series[si]?.tone || !litSeries.length) return base(si)
    // The first highlighted series is always primary, whatever its position.
    const rank = series.filter((s) => litSeries.includes(s.name)).findIndex((s) => s === series[si])
    return stacked ? palette.compose(rank) : palette.compare(rank)
  }
  const muted = (si: number): Paint => {
    // Number the greys by position among the muted series so that neighbours in
    // a stack always differ.
    const rank = series.slice(0, si).filter((s) => !litSeries.includes(s.name)).length
    return palette.neutral(litSeries.length ? rank : si)
  }

  return {
    block,
    ...size,
    reserve: size.reserve ?? { top: 0, bottom: 0 },
    showCategories,
    categories,
    series,
    format: makeFormat(block.unit, numbers),
    palette,
    showLabels: block.value_labels !== false,
    isLit,
    hasHighlight,
    paint: (si, category) => {
      if (!hasHighlight) return lit(si)
      if (!isLit(si, category)) return muted(si)
      const paint = lit(si)
      return { ...paint, faint: paint.marked, faintInk: paint.markedInk }
    },
    seriesPaint: (si) => (isLit(si) ? lit(si) : muted(si)),
    noteFor: (category) => {
      const texts = (block.annotations ?? []).filter((a) => a.category === category)
      return texts.length ? texts.map((a) => a.text).join(' ') : undefined
    },
    noteInk: (category) =>
      litCategories.length && !litCategories.includes(category)
        ? undefined
        : 'var(--color-primary-text)',
    forecastFrom: forecastAt < 0 ? categories.length : forecastAt,
  }
}
