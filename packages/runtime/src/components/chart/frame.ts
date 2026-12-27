import { type ChartGrowth, type ChartUnit, growthSeries } from '@starside-io/verso-schema'
import { type Format, MINUS, makeFormat, parseUnit } from './format.js'
import { type Box, overlaps, spread } from './labels.js'
import { type ChartModel, totalAt } from './model.js'
import type { Paint } from './paint.js'
import { snugTicks } from './scale.js'
import { FONT, LINE, PAPER, label, line, lines, n, plate, rect, widest } from './svg.js'
import { textWidth, truncate, wrap } from './text.js'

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
  const width =
    SWATCH +
    10 +
    Math.max(
      0,
      ...items.map((i, k) => widest(rows[k] as string[], FONT.category, i.strong ? 600 : 400)),
    )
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
  // Room for half a line, so that the lowest mark does not touch the table.
  if (!m.showCategories) return { height: 6, draw: () => '' }
  const slot = step - 12
  // A long single word gets smaller type before it gets an ellipsis.
  const word = widest(
    m.categories.flatMap((c) => c.split(/\s+/)),
    FONT.category,
    600,
  )
  const size = Math.max(FONT.min, Math.min(FONT.category, (FONT.category * slot) / (word || 1)))
  const marked = m.categories.map((c, i) => (i >= m.forecastFrom ? forecastName(c) : c))
  // In a tight space the divider alone says what is a forecast.
  const categories = widest(marked, size, 600) > slot ? m.categories : marked
  const lit = m.categories.map((c) => !!m.block.highlight?.category && m.isLit(0, c))
  const longest = widest(categories, size, 600)
  let every = 1
  let rows: string[][]
  if (longest > slot && categories.length > 4 && categories.every((c) => c.length <= 10)) {
    // Dense time axis: a readable subset beats a row of ellipses.
    every = Math.ceil((longest + 16) / step)
    rows = categories.map((c) => [c])
  } else {
    rows = categories.map((c, i) => wrap(c, Math.max(slot, 24), size, 3, lit[i] ? 600 : 400))
  }
  const count = Math.max(1, ...rows.map((r) => r.length))
  const height = GAP_ABOVE + count * size * LINE
  const draw = (center: (i: number) => number, y: number): string =>
    categories
      .map((_, i) => {
        // Count from the end so the latest period always keeps its label.
        if ((categories.length - 1 - i) % every !== 0) return ''
        const own = rows[i] as string[]
        const mid = y + GAP_ABOVE + (own.length * size * LINE) / 2 - 2
        const half = widest(own, size) / 2
        const x = Math.max(half, Math.min(maxWidth - half, center(i)))
        return lines(x, mid, own, {
          size,
          anchor: 'middle',
          weight: lit[i] ? 600 : undefined,
          opacity: lit[i] ? undefined : 0.8,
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

/** What the line is called. The value is added unless the author wrote it. */
export const referenceText = (m: ChartModel, value: number, name?: string): string => {
  // Its own precision: a target of 15.6 must not read 16 between whole numbers.
  const shown = makeFormat(m.block.unit, [value])(value)
  if (!name) return shown
  const numbers = name.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/g) ?? []
  const said = name.includes(shown) || numbers.some((t) => Number(t) === Math.abs(value))
  return said ? name : `${name} ${shown}`
}

interface Reference {
  value: number
  text: string
  stroke: string
  fill?: string
}

export const references = (m: ChartModel): Reference[] =>
  (m.block.reference_lines ?? []).map(({ value, label: name, tone }) => ({
    value,
    text: referenceText(m, value, name),
    stroke: tone ? `var(--color-${tone})` : 'currentColor',
    fill: tone && tone !== 'muted' && tone !== 'surface' ? `var(--color-${tone}-text)` : undefined,
  }))

/** A stretch of a dashed line that runs over a mark, and the ink to use there. */
export interface Stretch {
  from: number
  to: number
  ink: string
}

/**
 * One dashed line, along x or y. It takes the ink of the marks it crosses and
 * is interrupted where text sits, so it never needs an outline of its own.
 */
export const dashed = (
  ref: { stroke: string },
  at: number,
  [from, to]: [number, number],
  gaps: readonly { from: number; to: number }[],
  marks: readonly Stretch[],
  vertical = false,
): string => {
  const edges = [from, to, ...gaps.flatMap((g) => [g.from, g.to])]
  edges.push(...marks.flatMap((k) => [k.from, k.to]))
  const stops = [...new Set(edges.filter((e) => e >= from && e <= to))].sort((a, b) => a - b)
  const pieces: Stretch[] = []
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, b] = [stops[i] as number, stops[i + 1] as number]
    const mid = (a + b) / 2
    if (b - a < 0.5 || gaps.some((g) => mid > g.from && mid < g.to)) continue
    // The last mark drawn is on top.
    const ink = marks.filter((k) => mid > k.from && mid < k.to).at(-1)?.ink ?? ref.stroke
    const prev = pieces.at(-1)
    if (prev && prev.ink === ink && prev.to === a) prev.to = b
    else pieces.push({ from: a, to: b, ink })
  }
  return pieces
    .map(({ from: a, to: b, ink }) => {
      const style = { stroke: ink, width: 2.5, dash: '9 7', offset: (a - from) % 16, opacity: 0.8 }
      return vertical ? line(at, a, at, b, style) : line(a, at, b, at, style)
    })
    .join('')
}

const NEAR = 5
/** Whether text in this box would touch a horizontal line at `y`. */
export const touches = (b: Box, y: number): boolean => y > b.y - NEAR && y < b.y + b.h + NEAR

// Between the end of a reference line and its name in the margin.
const REFERENCE_GAP = 12

/** Room to the right of the plot for names that find no free spot inside it. */
export const referenceMargin = (m: ChartModel): number => {
  const texts = references(m).map((r) => r.text)
  // Never so narrow that a word has to be cut.
  const word = widest(
    texts.flatMap((t) => t.split(/\s+/)),
    FONT.note,
    600,
  )
  const room = Math.min(m.width * 0.4, Math.max(m.width * 0.2, word))
  return (
    widest(
      texts.flatMap((t) => wrap(t, room, FONT.note, 3, 600)),
      FONT.note,
      600,
    ) + REFERENCE_GAP
  )
}

export interface ReferenceSpace {
  /** Left and right end of the plot, and its top and bottom. */
  span: [number, number]
  edges: [number, number]
  /** Text the lines must not strike through. */
  text: readonly Box[]
  /** Anything else a name may not cover. */
  marks: readonly { box: Box; ink?: string }[]
  /** Finer test than boxes, for lines and areas. */
  hits?: (b: Box) => boolean
  /** The mark under a horizontal line, where boxes do not describe it. */
  under?: (y: number) => Stretch[]
  /** Width reserved by an earlier attempt, 0 on the first. */
  margin: number
}

/**
 * Horizontal reference lines with their names. A name goes to a free spot at
 * either end of its line. Undefined when there is none: the caller then draws
 * again with `referenceMargin` to the right of the plot.
 */
export const drawReferences = (
  m: ChartModel,
  y: (v: number) => number,
  space: ReferenceSpace,
): { lines: string; names: string; boxes: Box[] } | undefined => {
  const refs = references(m)
  const [x0, x1] = space.span
  const [top, bottom] = space.edges
  const names: { box: Box; svg: string }[] = []
  if (space.margin) {
    const rows = refs.map((r) => wrap(r.text, space.margin - REFERENCE_GAP, FONT.note, 3, 600))
    const gap = Math.max(1, ...rows.map((r) => r.length)) * FONT.note * LINE + 6
    const ys = spread(
      refs.map((r) => y(r.value)),
      gap,
      top + gap / 2 - 6,
      Math.max(top + gap, bottom),
    )
    refs.forEach((r, i) => {
      const own = rows[i] as string[]
      const h = own.length * FONT.note * LINE
      names.push({
        box: {
          x: x1 + REFERENCE_GAP,
          y: (ys[i] as number) - h / 2,
          w: space.margin - REFERENCE_GAP,
          h,
        },
        svg: lines(x1 + REFERENCE_GAP, ys[i] as number, own, {
          size: FONT.note,
          weight: 600,
          fill: r.fill,
        }),
      })
    })
  } else {
    const levels = refs.map((r) => y(r.value))
    for (const [i, r] of refs.entries()) {
      const at = levels[i] as number
      const w = textWidth(r.text, FONT.note, 600)
      const h = FONT.note
      // At an end, slid in a little to clear a bracket. A narrow chart cannot
      // spare a margin, so there any gap between the marks will do.
      const slack = m.width < 700 ? Math.max(0, x1 - x0 - w) : 24
      const slides = Array.from({ length: Math.floor(slack / 12) + 1 }, (_, k) => k * 12)
      const spots = slides.flatMap((d) =>
        [at - 8 - h, at + 8].flatMap((by) =>
          [x1 - w - d, x0 + 4 + d].map((bx): Box => ({ x: bx, y: by, w, h })),
        ),
      )
      const free = spots.find(
        (b) =>
          b.x >= x0 &&
          b.y > top - 20 &&
          b.y + h < bottom - 4 &&
          !levels.some((l, k) => k !== i && touches(b, l)) &&
          ![...space.text, ...names.map((k) => k.box)].some((o) => overlaps(b, o, 6)) &&
          !space.marks.some((o) => overlaps(b, o.box, 6)) &&
          !space.hits?.(b),
      )
      if (!free) return undefined
      names.push({
        box: free,
        svg:
          plate(free.x, free.y - 1, w, h + 2) +
          label(free.x, free.y + h / 2, r.text, { size: FONT.note, weight: 600, fill: r.fill }),
      })
    }
  }
  const drawn = refs.map((r) => {
    const at = y(r.value)
    return dashed(
      r,
      at,
      space.span,
      space.text.filter((b) => touches(b, at)).map((b) => ({ from: b.x - 7, to: b.x + b.w + 7 })),
      [
        ...space.marks
          .filter(({ box: b, ink }) => ink && at > b.y && at < b.y + b.h)
          .map(({ box: b, ink }) => ({ from: b.x, to: b.x + b.w, ink: ink as string })),
        ...(space.under?.(at) ?? []),
      ],
    )
  })
  return {
    lines: drawn.join(''),
    names: names.map((k) => k.svg).join(''),
    boxes: names.map((k) => k.box),
  }
}

/** "2027" becomes "2027F". Names that already say so, and words, stay. */
export const forecastName = (name: string): string =>
  /^(FY\s?)?\d{2,4}$|^(Q[1-4]|H[12])(\s?\d{2,4})?$|^\d{4}\s?(Q[1-4]|H[12])$/i.test(name.trim())
    ? `${name}F`
    : name

const YEAR = /^(?:FY\s?)?((?:19|20)\d{2})\s?[A-Z]?$/i

/** Percent change from one category to another, or the CAGR between years. */
export const growthText = (m: ChartModel, g: ChartGrowth): string => {
  if (g.label !== undefined) return g.label
  const which = growthSeries(m.block, g)
  const at = (name: string): number => {
    const i = m.categories.indexOf(name)
    return which === 'stack' ? totalAt(m.series, i) : (m.series[which ?? 0]?.values[i] ?? 0)
  }
  const ratio = at(g.to) / at(g.from)
  const [from, to] = [g.from, g.to].map((c) => Number(YEAR.exec(c.trim())?.[1]))
  const years = (to as number) - (from as number)
  const compound = years >= 2 && ratio > 0
  const change = ((compound ? ratio ** (1 / years) : ratio) - 1) * 100
  const size = Math.abs(change)
  const digits = size < 9.95 ? 1 : 0
  const text = size.toFixed(digits)
  const sign = Number(text) === 0 ? '' : change < 0 ? MINUS : '+'
  return `${compound ? 'CAGR ' : ''}${sign}${text}%`
}

const BRACKET = 44

/**
 * Rows above a vertical chart: the name of the forecast, then one bracket per
 * growth, sharing a row where they do not overlap.
 */
export const headRows = (m: ChartModel) => {
  const at = (name: string) => m.categories.indexOf(name)
  const rows: ChartGrowth[][] = []
  for (const g of m.block.growth ?? []) {
    const row = rows.find((r) => r.every((o) => at(g.from) >= at(o.to) || at(g.to) <= at(o.from)))
    if (row) row.push(g)
    else rows.push([g])
  }
  const forecast = m.forecastFrom < m.categories.length ? 34 : 0
  const draw = (
    top: number,
    x: (i: number) => number,
    /** Where the text or mark above a category begins. */
    peak: (i: number, g: ChartGrowth) => number,
    /** Where the forecast begins. */
    divider: number,
    bottom: number,
    right: number,
    text: readonly Box[] = [],
  ): string => {
    let svg = ''
    if (forecast) {
      const w = textWidth('Forecast', FONT.note, 600)
      const flip = divider + 10 + w > right
      const cuts = text.filter((b) => divider > b.x - 4 && divider < b.x + b.w + 4)
      const stops = [top + 2, ...cuts.flatMap((b) => [b.y - 4, b.y + b.h + 4]), bottom]
      for (let i = 0; i < stops.length; i += 2) {
        const [a, b] = [stops[i] as number, stops[i + 1] as number]
        if (b > a) svg += line(divider, a, divider, b, { opacity: 0.4 })
      }
      svg += label(divider + (flip ? -10 : 10), top + 13, 'Forecast', {
        size: FONT.note,
        weight: 600,
        anchor: flip ? 'end' : 'start',
        opacity: 0.8,
      })
    }
    rows.forEach((row, ri) => {
      const level = top + forecast + ri * BRACKET + 18
      for (const g of row) {
        const [a, b] = [at(g.from), at(g.to)]
        const shared = (i: number, end: 'from' | 'to') =>
          row.some((o) => o !== g && at(o[end]) === i) ? 7 : 0
        const xa = x(a) + shared(a, 'to')
        const xb = x(b) - shared(b, 'from')
        const ya = Math.max(level + 8, peak(a, g) - 8)
        const yb = Math.max(level + 14, peak(b, g) - 6)
        svg += `<path d="M${n(xa)} ${n(ya)}V${n(level)}H${n(xb)}V${n(yb)}" fill="none" stroke="currentColor" stroke-opacity="0.6" stroke-width="2"/>`
        svg += `<path d="M${n(xb - 6)} ${n(yb - 9)}L${n(xb)} ${n(yb)}L${n(xb + 6)} ${n(yb - 9)}" fill="none" stroke="currentColor" stroke-opacity="0.6" stroke-width="2"/>`
        const name = growthText(m, g)
        const room = xb - xa - 20
        const size = Math.max(
          FONT.min,
          Math.min(FONT.value, (FONT.value * room) / textWidth(name, FONT.value, 700)),
        )
        const w = textWidth(name, size, 700)
        svg += rect((xa + xb) / 2 - w / 2 - 8, level - 14, w + 16, 28, PAPER)
        svg += label((xa + xb) / 2, level, name, {
          size,
          weight: 700,
          anchor: 'middle',
        })
      }
    })
    return svg
  }
  /** The space the ends of the brackets take, for names that share it. */
  const legs = (
    top: number,
    x: (i: number) => number,
    peak: (i: number) => number,
  ): { box: Box }[] =>
    rows.flat().flatMap((g) =>
      [at(g.from), at(g.to)].map((i) => ({
        box: { x: x(i) - 9, y: top, w: 18, h: Math.max(0, peak(i) - top) },
      })),
    )
  return { height: forecast + rows.length * BRACKET, draw, legs }
}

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
  // The outer ticks enclose the data: a mark beyond the last gridline is
  // impossible to read.
  const ticks = snugTicks(lo, hi, m.height < 380 ? 3 : 5)
  const domain: [number, number] = [
    axis?.min ?? (ticks[0] as number),
    axis?.max ?? (ticks.at(-1) as number),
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
      ) + 12,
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

/** Length of the line that ties a note to its mark, with the gap at both ends. */
const LEADER = 30

/**
 * Callout text above a mark. `ink` follows the mark, `on` puts it on a plate.
 * With `leader` it stands clear of what is under it and a short line connects
 * the two: straight on top of a value a note reads as a second value.
 */
export const note = (text: string, maxWidth: number, ink?: string, on = false, leader = false) => {
  const rows = wrap(text, maxWidth, FONT.note, 3, 600)
  const lift = leader ? LEADER : 0
  const height = rows.length * FONT.note * LINE + 8 + lift
  const width = widest(rows, FONT.note, 600)
  const place = (x: number, limit: number) => Math.max(width / 2, Math.min(limit - width / 2, x))
  return {
    rows,
    height,
    width,
    /** The space the text takes when it is drawn with the same arguments. */
    box: (x: number, bottom: number, limit: number): Box => ({
      x: place(x, limit) - width / 2,
      y: bottom - height,
      w: width,
      h: height - 6,
    }),
    draw: (x: number, bottom: number, limit: number): string => {
      const cx = place(x, limit)
      return (
        (on ? plate(cx - width / 2, bottom - height, width, height - lift - 4) : '') +
        (leader ? line(x, bottom - lift + 1, x, bottom - 3, { opacity: 0.55, width: 2 }) : '') +
        lines(cx, bottom - lift - (height - lift) / 2 - 2, rows, {
          size: FONT.note,
          weight: 600,
          anchor: 'middle',
          fill: ink,
        })
      )
    },
  }
}
