import type { ChartUnit } from '@starside-io/verso-schema'
import { type Format, makeFormat, parseUnit } from './format.js'
import { spread } from './labels.js'
import type { ChartModel } from './model.js'
import type { Paint } from './paint.js'
import { niceTicks } from './scale.js'
import { FONT, LINE, label, line, lines, rect, widest } from './svg.js'
import { textWidth, truncate, wrap } from './text.js'

// Under the dashes, so they also show on top of a dark mark.
export const PAPER = 'var(--chart-paper, var(--color-background))'
const REFERENCE = 'var(--color-accent)'
const SWATCH = 14
// Between the baseline and the category names, clear of the lowest tick label.
const GAP_ABOVE = 22

export interface LegendItem {
  name: string
  paint: Paint
  strong?: boolean
}

/** Legend in one or more rows across the top, flush left with the slide text. */
export const topLegend = (items: readonly LegendItem[], width: number) => {
  let x = 0
  let row = 0
  let svg = ''
  const step = 32
  for (const item of items) {
    const name = truncate(item.name, width - SWATCH - 8, FONT.category)
    const w = SWATCH + 8 + textWidth(name, FONT.category, item.strong ? 600 : 400)
    if (x > 0 && x + w > width) {
      x = 0
      row++
    }
    const y = 12 + row * step
    svg += rect(x, y - SWATCH / 2, SWATCH, SWATCH, item.paint.css)
    svg += label(x + SWATCH + 8, y, name, {
      size: FONT.category,
      weight: item.strong ? 600 : undefined,
      opacity: item.strong ? undefined : 0.8,
    })
    x += w + 28
  }
  return { svg, height: items.length ? (row + 1) * step + 12 : 0 }
}

/** Names stacked to the right of the plot, each as close to its target as fits. */
export const sideLegend = (items: readonly LegendItem[], maxWidth: number) => {
  const textMax = maxWidth - SWATCH - 10
  const rows = items.map((i) => wrap(i.name, textMax, FONT.category, 2, i.strong ? 600 : 400))
  const width = SWATCH + 10 + widest(rows.flat(), FONT.category, 600)
  const gap = Math.max(1, ...rows.map((r) => r.length)) * FONT.category * LINE + 8
  const draw = (x: number, targets: readonly number[], lo: number, hi: number): string => {
    const ys = spread(targets, gap, lo + gap / 2, hi - gap / 2)
    return items
      .map((item, i) => {
        const y = ys[i] as number
        const first = y - (((rows[i] as string[]).length - 1) * FONT.category * LINE) / 2
        return (
          rect(x, first - SWATCH / 2, SWATCH, SWATCH, item.paint.css) +
          lines(x + SWATCH + 10, y, rows[i] as string[], {
            size: FONT.category,
            weight: item.strong ? 600 : undefined,
            opacity: item.strong ? undefined : 0.8,
          })
        )
      })
      .join('')
  }
  return { width, draw }
}

export const legendItems = (m: ChartModel): LegendItem[] =>
  m.series.map((s, i) => ({
    name: s.name,
    paint: m.seriesPaint(i),
    strong: !!m.block.highlight?.series && m.isLit(i),
  }))

/** Category names under a vertical chart: wrapped, or thinned out when dense. */
export const categoryAxis = (m: ChartModel, step: number, maxWidth: number) => {
  const { categories } = m
  const size = FONT.category
  const slot = step - 12
  const bold = (c: string) => !!m.block.highlight?.category && m.isLit(0, c)
  const longest = widest(categories, size, 600)
  let every = 1
  let rows: string[][]
  if (longest > slot && categories.length > 8 && categories.every((c) => c.length <= 10)) {
    // Dense time axis: a readable subset beats a row of ellipses.
    every = Math.ceil((longest + 16) / step)
    rows = categories.map((c) => [c])
  } else {
    rows = categories.map((c) => wrap(c, Math.max(slot, 24), size, 3, bold(c) ? 600 : 400))
  }
  const count = Math.max(1, ...rows.map((r) => r.length))
  const height = GAP_ABOVE + count * size * LINE
  const draw = (center: (i: number) => number, y: number): string =>
    categories
      .map((c, i) => {
        // Count from the end so the latest period always keeps its label.
        if ((categories.length - 1 - i) % every !== 0) return ''
        const own = rows[i] as string[]
        const mid = y + GAP_ABOVE + (own.length * size * LINE) / 2 - 2
        const half = widest(own, size) / 2
        const x = Math.max(half, Math.min(maxWidth - half, center(i)))
        return lines(x, mid, own, {
          size,
          anchor: 'middle',
          weight: bold(c) ? 600 : undefined,
          opacity: bold(c) ? undefined : 0.8,
        })
      })
      .join('')
  return { height, draw }
}

/** Ticks are rounder than the data: as few decimals as tell them apart. */
export const tickFormat = (unit: ChartUnit | undefined, ticks: readonly number[]): Format => {
  const { prefix, suffix } = parseUnit(unit)
  return makeFormat({ prefix, suffix }, ticks)
}

/** Reference values take part in the scale, so their lines are always in view. */
export const withReferences = (m: ChartModel, values: readonly number[]): number[] => [
  ...values,
  ...(m.block.reference_lines ?? []).map((r) => r.value),
]

/**
 * Dashed lines across the plot. The label sits at the end where the marks leave
 * more room, `crowded` being the share of the scale the outer marks reach.
 */
export const referenceLines = (
  m: ChartModel,
  at: (v: number) => number,
  span: [number, number],
  crowded: { start: number; end: number },
): string =>
  (m.block.reference_lines ?? [])
    .map(({ value, label: name }) => {
      const y = at(value)
      const text = `${name ? `${name} ` : ''}${m.format(value)}`
      const clear = (level: number) => Math.abs(level - value)
      const left = clear(crowded.start) >= clear(crowded.end)
      return (
        line(span[0], y, span[1], y, { stroke: PAPER, width: 6, opacity: 0.85 }) +
        line(span[0], y, span[1], y, { stroke: REFERENCE, width: 2.5, dash: '9 7' }) +
        label(left ? span[0] + 4 : span[1] - 4, y - 16, text, {
          size: FONT.note,
          weight: 600,
          anchor: left ? 'start' : 'end',
          fill: 'var(--color-accent-text)',
          halo: true,
        })
      )
    })
    .join('')

/** Widest a callout may run: over neighbours that stay below its own mark. */
export const noteRoom = (m: ChartModel, i: number, peaks: readonly number[], step: number) => {
  const own = peaks[i] as number
  const free = (k: number) =>
    k >= 0 &&
    k < peaks.length &&
    (peaks[k] as number) < own &&
    !m.noteFor(m.categories[k] as string)
  // At either end the text slides inwards, over the one neighbour there is.
  const sides = Number(free(i - 1)) + Number(free(i + 1))
  const both = i === 0 || i === peaks.length - 1 ? sides === 1 : sides === 2
  return Math.max(both ? step * (sides === 2 ? 2.6 : 1.9) : step - 8, 110)
}

export interface ValueAxis {
  domain: [number, number]
  ticks: number[]
  width: number
  format: Format
}

/**
 * Domain plus optional ticks. A hidden axis hugs the data so marks use the full
 * height; a visible one snaps to round numbers.
 */
export const valueAxis = (
  m: ChartModel,
  data: readonly number[],
  opts: { show: boolean; zero: boolean },
): ValueAxis => {
  const axis = m.block.y_axis
  let lo = Math.min(...data)
  let hi = Math.max(...data)
  if (opts.zero) {
    lo = Math.min(0, lo)
    hi = Math.max(0, hi)
  }
  lo = axis?.min ?? lo
  hi = axis?.max ?? hi
  if (lo === hi) hi = lo + 1
  if (!opts.show) return { domain: [lo, hi], ticks: [], width: 0, format: m.format }
  const ticks = niceTicks(lo, hi, m.height < 380 ? 3 : 5)
  // Reach for the outer round number only when it is close. Data that peaks at
  // 104 does not deserve an axis up to 150.
  const step = (ticks[1] as number) - (ticks[0] as number)
  const reach = (value: number, tick: number) =>
    Math.abs(tick - value) <= step * 0.35 ? tick : value
  const domain: [number, number] = [
    axis?.min ?? reach(lo, ticks[0] as number),
    axis?.max ?? reach(hi, ticks.at(-1) as number),
  ]
  const visible = ticks.filter((t) => t >= domain[0] - 1e-9 && t <= domain[1] + 1e-9)
  const format = tickFormat(m.block.y_axis?.unit ?? m.block.unit, visible)
  return {
    domain,
    format,
    ticks: visible,
    width:
      widest(
        visible.map((t) => format(t)),
        FONT.axis,
      ) + 14,
  }
}

export const drawValueAxis = (
  m: ChartModel,
  axis: ValueAxis,
  y: (v: number) => number,
  right: number,
): string =>
  axis.ticks
    .map((t) => {
      const grid =
        m.block.y_axis?.gridlines === false
          ? ''
          : line(axis.width, y(t), right, y(t), { opacity: t === 0 ? 0.45 : 0.13, width: 1.2 })
      return (
        grid +
        label(axis.width - 12, y(t), axis.format(t), {
          size: FONT.axis,
          anchor: 'end',
          opacity: 0.75,
        })
      )
    })
    .join('')

/**
 * Smallest top edge that leaves `room` above every mark. `share` is the height
 * of the mark as a fraction of the plot, `bottom` the lower edge of the plot.
 */
export const fitStart = (
  bottom: number,
  start: number,
  marks: readonly { share: number; room: number }[],
): number => {
  let top = start
  for (const { share, room } of marks) {
    if (share <= 0) continue
    top = Math.max(top, (start + room - bottom * (1 - share)) / share)
  }
  return Math.min(top, bottom - 40)
}

/** Callout text above a mark. */
export const note = (text: string, maxWidth: number) => {
  const rows = wrap(text, maxWidth, FONT.note, 3, 600)
  const height = rows.length * FONT.note * LINE + 8
  return {
    rows,
    height,
    width: widest(rows, FONT.note, 600),
    draw: (x: number, bottom: number, limit: number): string => {
      const half = widest(rows, FONT.note, 600) / 2
      const cx = Math.max(half, Math.min(limit - half, x))
      return lines(cx, bottom - height / 2 - 2, rows, {
        size: FONT.note,
        weight: 600,
        anchor: 'middle',
        fill: 'var(--color-primary-text)',
      })
    },
  }
}
