import {
  categoryAxis,
  drawValueAxis,
  fitStart,
  legendItems,
  note,
  noteRoom,
  referenceLines,
  sideLegend,
  topLegend,
  valueAxis,
  withReferences,
} from './frame.js'
import { type Box, declutter } from './labels.js'
import { type ChartModel, type Drawing, totalAt } from './model.js'
import { band, linear } from './scale.js'
import { FONT, baseline, label, rect, widest } from './svg.js'
import { textWidth } from './text.js'

const LABEL_ROOM = FONT.value + 11

/** Pick the size at which every label fits its slot, or fall back to a subset. */
const fitLabels = (texts: readonly string[], slot: number) => {
  const need = widest(texts, FONT.value, 600)
  const size = Math.min(FONT.value, Math.max(FONT.min, (FONT.value * (slot - 10)) / (need || 1)))
  return { size, all: widest(texts, size, 600) <= slot }
}

export const drawColumn = (m: ChartModel): Drawing => {
  const { width, height, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const wantsLegend = series.length > 1 && mode !== 'none'
  const top = wantsLegend && mode !== 'right' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = wantsLegend && mode === 'right' ? sideLegend(items, width * 0.26) : undefined
  const right = width - (side ? side.width + 24 : 0)

  const values = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const texts = values.map((v) => format(v))
  // Decide on the axis before the gutter exists; the slot barely changes.
  const probe = band(categories.length, 0, right, series.length > 1 ? 0.8 : 0.64)
  const slot = series.length > 1 ? probe.size / series.length : probe.step
  const fit = fitLabels(texts, slot)
  const labelled = m.showLabels
  const showAxis = m.block.y_axis?.show ?? (!labelled || !fit.all)
  const axis = valueAxis(m, withReferences(m, values), { show: showAxis, zero: true })

  const cap = (90 + width * 0.07) * (series.length > 1 ? 1.5 : 1)
  const x = band(categories.length, axis.width, right, series.length > 1 ? 0.8 : 0.64, cap)
  const cats = categoryAxis(m, x.step, width)
  const [lo, hi] = axis.domain
  const negative = values.some((v) => v < 0)
  const bottom = height - cats.height - (negative && labelled ? LABEL_ROOM : 0)

  const peak = (i: number) => Math.max(0, ...series.map((s) => s.values[i] ?? 0))
  const peaks = categories.map((_, i) => peak(i))
  const notes = categories.map((c, i) => {
    const text = m.noteFor(c)
    return text ? note(text, noteRoom(m, i, peaks, x.step)) : undefined
  })
  const plotTop = fitStart(
    bottom,
    top.height + (showAxis ? 10 : 0),
    categories.map((_, i) => ({
      share: (peak(i) - lo) / (hi - lo),
      room: (labelled ? LABEL_ROOM : 6) + (notes[i]?.height ?? 0),
    })),
  )
  const y = linear([lo, hi], [bottom, plotTop])

  let marks = ''
  const labels: { box: Box; priority: number; svg: string }[] = []
  const noteBoxes: Box[] = []
  const n = series.length
  const thick = x.size / n
  const extreme = Math.max(...values.map(Math.abs))
  categories.forEach((c, ci) => {
    series.forEach((s, si) => {
      const v = s.values[ci]
      if (v === null || v === undefined) return
      const cx = x.center(ci) - x.size / 2 + thick * (si + 0.5)
      const w = n > 1 ? thick - 3 : thick
      marks += rect(cx - w / 2, Math.min(y(v), y(0)), w, Math.abs(y(v) - y(0)), m.paint(si, c).css)
      if (!labelled) return
      const text = format(v)
      const ly = v < 0 ? y(v) + LABEL_ROOM / 2 : y(v) - LABEL_ROOM / 2
      const lit = m.hasHighlight && m.isLit(si, c)
      const w2 = textWidth(text, fit.size, 600)
      labels.push({
        box: { x: cx - w2 / 2, y: ly - fit.size / 2, w: w2, h: fit.size },
        priority:
          (lit ? 4 : 0) +
          (ci === categories.length - 1 ? 2 : 0) +
          (ci === 0 || m.noteFor(c) ? 1 : 0) +
          (Math.abs(v) === extreme ? 1 : 0),
        svg: label(cx, ly, text, {
          size: fit.size,
          weight: 600,
          anchor: 'middle',
          opacity: m.hasHighlight && !lit ? 0.75 : undefined,
          halo: true,
        }),
      })
    })
    const own = notes[ci]
    if (own) {
      const at = y(peak(ci)) - (labelled ? LABEL_ROOM : 6)
      marks += own.draw(x.center(ci), at, width)
      noteBoxes.push({
        x: x.center(ci) - own.width / 2,
        y: at - own.height,
        w: own.width,
        h: own.height - 6,
      })
    }
  })
  // Dense charts keep only the labels that carry the story; the axis that
  // appears in that case covers the rest.
  const chosen = fit.all ? labels : labels.filter((l) => l.priority > 0)
  const kept = declutter(chosen, noteBoxes, 3)

  return {
    height,
    body: [
      top.svg,
      drawValueAxis(m, axis, y, right),
      marks,
      baseline(axis.width, y(0), right, y(0)),
      referenceLines(m, y, [axis.width, right], {
        start: peaks[0] ?? 0,
        end: peaks.at(-1) ?? 0,
      }),
      kept.map((l) => l.svg).join(''),
      cats.draw(x.center, bottom + (negative && labelled ? LABEL_ROOM : 0)),
      side?.draw(
        right + 24,
        items.map((_, i) => plotTop + 14 + i * 34),
        plotTop,
        bottom,
      ),
    ].join(''),
  }
}

export const drawStackedColumn = (m: ChartModel): Drawing => {
  const { width, height, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const named = series.length > 1 && mode !== 'none'
  const top = named && mode === 'top' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = named && mode !== 'top' ? sideLegend(items, width * 0.28) : undefined
  const right = width - (side ? side.width + 20 : 0)

  const totals = categories.map((_, i) => totalAt(series, i))
  const showAxis = m.block.y_axis?.show ?? !m.showLabels
  const axis = valueAxis(m, withReferences(m, totals), { show: showAxis, zero: true })
  const x = band(categories.length, axis.width, right, 0.68, 100 + width * 0.09)
  const cats = categoryAxis(m, x.step, width)
  const bottom = height - cats.height
  // Shares that all add up to the same number (100%) need no total on top.
  const same = totals.every(
    (t) => Math.abs(t - (totals[0] as number)) <= (totals[0] as number) * 0.005,
  )
  const totalTexts = totals.map((t) => format(t))
  const totalFits = widest(totalTexts, FONT.total, 700) <= x.step - 4
  const showTotals =
    m.showLabels && series.length > 1 && !(same && categories.length > 1) && totalFits
  const notes = categories.map((c, i) => {
    const text = m.noteFor(c)
    return text ? note(text, noteRoom(m, i, totals, x.step)) : undefined
  })
  const [lo, hi] = axis.domain
  const above = showTotals ? LABEL_ROOM : 6
  const plotTop = fitStart(
    bottom,
    top.height + (showAxis ? 10 : 0),
    totals.map((t, i) => ({ share: (t - lo) / (hi - lo), room: above + (notes[i]?.height ?? 0) })),
  )
  const y = linear([lo, hi], [bottom, plotTop])

  let body = top.svg + drawValueAxis(m, axis, y, right)
  const lastMid: number[] = []
  categories.forEach((c, ci) => {
    const cx = x.center(ci)
    let level = 0
    series.forEach((s, si) => {
      const v = s.values[ci] ?? 0
      const y1 = y(level)
      const y2 = y(level + v)
      level += v
      if (ci === categories.length - 1) lastMid[si] = (y1 + y2) / 2
      if (v <= 0) return
      const paint = m.paint(si, c)
      // A hairline of background separates segments; the bottom one sits on
      // the baseline untouched.
      const gap = level - v > 0 ? 2.5 : 0
      body += rect(cx - x.size / 2, y2, x.size, Math.max(1, y1 - y2 - gap), paint.css)
      const text = format(v)
      const h = y1 - y2 - gap
      const size = Math.min(FONT.value, Math.max(FONT.min, h - 6))
      if (m.showLabels && h >= size + 4 && textWidth(text, size, 600) <= x.size - 8) {
        body += label(cx, y2 + h / 2, text, {
          size,
          weight: 600,
          anchor: 'middle',
          fill: paint.ink,
        })
      }
    })
    const total = totals[ci] as number
    if (showTotals) {
      body += label(cx, y(total) - LABEL_ROOM / 2, totalTexts[ci] as string, {
        size: FONT.total,
        weight: 700,
        anchor: 'middle',
      })
    }
    body += notes[ci]?.draw(cx, y(total) - above, width) ?? ''
  })
  body += baseline(axis.width, y(0), right, y(0))
  body += referenceLines(m, y, [axis.width, right], {
    start: totals[0] ?? 0,
    end: totals.at(-1) ?? 0,
  })
  body += cats.draw(x.center, bottom)
  // With wide gaps between columns, start the names right at the last column.
  const legendX = Math.min(right + 20, x.center(categories.length - 1) + x.size / 2 + 20)
  if (side)
    body += side.draw(legendX, lastMid, Math.min(plotTop, lastMid.at(-1) as number) - 16, bottom)
  return { height, body }
}
