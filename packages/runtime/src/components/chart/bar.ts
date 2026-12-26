import { PAPER, legendItems, sideLegend, tickFormat, topLegend, withReferences } from './frame.js'
import { type ChartModel, type Drawing, totalAt } from './model.js'
import { band, linear, niceTicks } from './scale.js'
import { FONT, LINE, baseline, label, line, lines, rect, widest } from './svg.js'
import { textWidth, wrap } from './text.js'

const PAD = 10

/** Horizontal bars, grouped or stacked. */
const drawHorizontal = (m: ChartModel, stacked: boolean): Drawing => {
  const { width, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const wantsLegend = series.length > 1 && mode !== 'none'
  const top = wantsLegend && mode !== 'right' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = wantsLegend && mode === 'right' ? sideLegend(items, width * 0.26) : undefined
  const right = width - (side ? side.width + 24 : 0)

  const axisRow = (m.block.y_axis?.show ?? !m.showLabels) ? 34 : 0
  // Names of reference lines run along the top, above the first bar.
  const referenceRow = m.block.reference_lines?.length ? 34 : 0
  const lanes = stacked ? 1 : series.length
  // Few rows get thicker bars, up to the point where they stop reading as bars.
  const ideal = lanes > 1 ? 60 + lanes * 58 : 176
  const available = m.height - top.height - axisRow - referenceRow
  const plotH = m.fixed ? available : Math.min(available, categories.length * ideal)
  const plotTop = top.height + referenceRow
  const height = plotTop + plotH + axisRow
  const plotBottom = plotTop + plotH
  const rows = band(
    categories.length,
    plotTop,
    plotBottom,
    lanes > 1 ? 0.8 : 0.62,
    lanes > 1 ? lanes * 60 : 96,
  )

  const strong = (c: string) => !!m.block.highlight?.category && m.isLit(0, c)
  const maxLines = Math.max(1, Math.min(2, Math.floor((rows.step - 4) / (FONT.category * LINE))))
  const catSize = Math.max(FONT.min, Math.min(FONT.category, rows.step - 6))
  const names = categories.map((c) =>
    wrap(c, width * 0.36, catSize, maxLines, strong(c) ? 600 : 400),
  )
  const gutter = widest(names.flat(), catSize, 600) + 18

  const totals = categories.map((_, i) => totalAt(series, i))
  const values = stacked
    ? totals
    : series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const extent = withReferences(m, values)
  const references = m.block.reference_lines ?? []
  let lo = Math.min(0, m.block.y_axis?.min ?? 0, ...extent)
  let hi = m.block.y_axis?.max ?? Math.max(0, ...extent)
  if (lo === hi) hi = 1
  const ticks = axisRow ? niceTicks(lo, hi, 4) : []
  if (axisRow) {
    lo = m.block.y_axis?.min ?? (ticks[0] as number)
    hi = m.block.y_axis?.max ?? (ticks.at(-1) as number)
  }

  const same =
    stacked &&
    totals.every((t) => Math.abs(t - (totals[0] as number)) <= (totals[0] as number) * 0.005)
  const endLabels =
    m.showLabels && !(stacked && (series.length === 1 ? false : same && totals.length > 1))
  const lane = (rows.size - (lanes - 1) * 3) / lanes
  const size = Math.max(FONT.min, Math.min(stacked ? FONT.total : FONT.value, lane + 2))
  const endWidth = (v: number) => (endLabels ? textWidth(format(v), size, 600) + PAD : 0)
  const notes = categories.map((c) => {
    const text = m.noteFor(c)
    return text ? wrap(text, width * 0.24, FONT.note, 2, 600) : undefined
  })
  const noteWidth = (i: number) =>
    notes[i] ? widest(notes[i] as string[], FONT.note, 600) + 18 : 0

  // Longest possible plot such that every bar keeps room for its end label.
  const left = gutter + Math.max(0, ...values.filter((v) => v < 0).map((v) => endWidth(v) + 14))
  let plotW = right - left - (axisRow ? textWidth(format(hi), FONT.axis) / 2 : 0)
  categories.forEach((_, ci) => {
    const own = stacked ? [totals[ci] as number] : series.map((s) => s.values[ci] ?? 0)
    for (const v of own) {
      const share = (Math.max(0, v) - lo) / (hi - lo)
      if (share > 0) {
        plotW = Math.min(plotW, (right - left - endWidth(Math.max(0, v)) - noteWidth(ci)) / share)
      }
    }
  })
  const x = linear([lo, hi], [left, left + Math.max(40, plotW)])

  let body = top.svg
  const tickLabel = tickFormat(m.block.y_axis?.unit ?? m.block.unit, ticks)
  for (const t of ticks) {
    if (t < lo - 1e-9 || t > hi + 1e-9) continue
    body += label(x(t), plotBottom + 20, tickLabel(t), {
      size: FONT.axis,
      anchor: 'middle',
      opacity: 0.75,
    })
  }
  categories.forEach((c, ci) => {
    const cy = rows.center(ci)
    body += lines(0, cy, names[ci] as string[], {
      size: catSize,
      weight: strong(c) ? 600 : undefined,
      opacity: strong(c) || !m.block.highlight?.category ? 0.95 : 0.75,
    })
    let end = x(0)
    if (stacked) {
      let level = 0
      series.forEach((s, si) => {
        const v = s.values[ci] ?? 0
        if (v <= 0) return
        const gap = level > 0 ? 2.5 : 0
        const x1 = x(level) + gap
        level += v
        const w = x(level) - x1
        const paint = m.paint(si, c)
        body += rect(x1, cy - rows.size / 2, Math.max(1, w), rows.size, paint.css)
        const text = format(v)
        const inner = Math.min(FONT.value, Math.max(FONT.min, rows.size - 6))
        if (m.showLabels && textWidth(text, inner, 600) <= w - 10 && rows.size >= inner) {
          body += label(x1 + w / 2, cy, text, {
            size: inner,
            weight: 600,
            anchor: 'middle',
            fill: paint.ink,
          })
        }
      })
      end = x(level)
      if (endLabels && series.length > 1) {
        body += label(end + PAD, cy, format(level), { size, weight: 700 })
        end += endWidth(level)
      }
    } else {
      series.forEach((s, si) => {
        const v = s.values[ci]
        if (v === null || v === undefined) return
        const y = cy - rows.size / 2 + si * (lane + 3)
        body += rect(Math.min(x(0), x(v)), y, Math.abs(x(v) - x(0)), lane, m.paint(si, c).css)
        if (endLabels) {
          const lit = !m.hasHighlight || m.isLit(si, c)
          body += label(v < 0 ? x(v) - PAD : x(v) + PAD, y + lane / 2, format(v), {
            size,
            weight: 600,
            anchor: v < 0 ? 'end' : 'start',
            opacity: lit ? undefined : 0.75,
          })
        }
        if (v >= 0) end = Math.max(end, x(v) + endWidth(v))
      })
    }
    const own = notes[ci]
    if (own) {
      body += lines(end + 18, cy, own, {
        size: FONT.note,
        weight: 600,
        fill: 'var(--color-primary-text)',
      })
    }
  })
  body += baseline(x(0), plotTop, x(0), plotBottom)
  for (const { value, label: name } of references) {
    const text = `${name ? `${name} ` : ''}${format(value)}`
    const half = textWidth(text, FONT.note, 600) / 2
    body += line(x(value), plotTop - 6, x(value), plotBottom, {
      stroke: PAPER,
      width: 6,
      opacity: 0.85,
    })
    body += line(x(value), plotTop - 6, x(value), plotBottom, {
      stroke: 'var(--color-accent)',
      width: 2.5,
      dash: '9 7',
    })
    body += label(Math.max(half, Math.min(right - half, x(value))), plotTop - 22, text, {
      size: FONT.note,
      weight: 600,
      anchor: 'middle',
      fill: 'var(--color-accent-text)',
    })
  }
  if (axisRow) body += line(x(lo), plotBottom, x(hi), plotBottom, { opacity: 0.2 })
  body +=
    side?.draw(
      right + 24,
      items.map((_, i) => plotTop + 16 + i * 34),
      plotTop,
      plotBottom,
    ) ?? ''
  return { height, body }
}

export const drawBar = (m: ChartModel): Drawing => drawHorizontal(m, false)
export const drawStackedBar = (m: ChartModel): Drawing => drawHorizontal(m, true)
