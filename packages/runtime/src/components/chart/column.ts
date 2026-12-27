import {
  categoryAxis,
  drawReferences,
  drawValueAxis,
  fitStart,
  headRows,
  legendItems,
  note,
  noteRoom,
  referenceMargin,
  references,
  sideLegend,
  topLegend,
  touches,
  valueAxis,
  withReferences,
} from './frame.js'
import { type Box, declutter } from './labels.js'
import { type ChartModel, type Drawing, totalAt } from './model.js'
import { band, linear } from './scale.js'
import { FONT, bar, baseline, label, widest } from './svg.js'
import { textWidth } from './text.js'

const LABEL_ROOM = FONT.value + 11
/** Between the last column of a stack and the names of its parts. */
const NAME_GAP = 20

/** Pick the size at which every label fits its slot, or fall back to a subset. */
const fitLabels = (texts: readonly string[], slot: number) => {
  const need = widest(texts, FONT.value, 600)
  const size = Math.min(FONT.value, Math.max(FONT.min, (FONT.value * (slot - 10)) / (need || 1)))
  return { size, all: widest(texts, size, 600) <= slot }
}

/** `margin` is room to the right of the plot for the names of reference lines. */
export const drawColumn = (m: ChartModel, margin = 0): Drawing => {
  const { width, height, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const wantsLegend = series.length > 1 && mode !== 'none'
  const top = wantsLegend && mode !== 'right' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = wantsLegend && mode === 'right' ? sideLegend(items, width * 0.26) : undefined
  const right = width - (side ? side.width + 24 : 0) - margin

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
  const head = headRows(m)
  const [lo, hi] = axis.domain
  const negative = values.some((v) => v < 0)
  const under = negative && labelled ? LABEL_ROOM : 0
  const insets = { top: 0, bottom: cats.height + under }
  const bottom = height - Math.max(insets.bottom, m.reserve.bottom)

  const peak = (i: number) => Math.max(0, ...series.map((s) => s.values[i] ?? 0))
  const peaks = categories.map((_, i) => peak(i))
  const notes = categories.map((c, i) => {
    const text = m.noteFor(c)
    return text
      ? note(text, noteRoom(m, i, peaks, x.step), m.noteInk(c), showAxis, labelled)
      : undefined
  })
  const start = top.height + head.height + (showAxis ? 10 : 0)
  const plotTop = fitStart(
    bottom,
    start,
    categories.map((_, i) => ({
      share: (peak(i) - lo) / (hi - lo),
      room: (labelled ? LABEL_ROOM : 6) + (notes[i]?.height ?? 0),
    })),
  )
  const y = linear([lo, hi], [bottom, plotTop])
  const levels = references(m).map((r) => y(r.value))

  let bars = ''
  let callouts = ''
  const labels: { box: Box; priority: number; svg: string }[] = []
  const noteBoxes: Box[] = []
  const marks: { box: Box; ink: string }[] = []
  const n = series.length
  const thick = x.size / n
  const extreme = Math.max(...values.map(Math.abs))
  categories.forEach((c, ci) => {
    const forecast = ci >= m.forecastFrom
    series.forEach((s, si) => {
      const v = s.values[ci]
      if (v === null || v === undefined) return
      const cx = x.center(ci) - x.size / 2 + thick * (si + 0.5)
      const w = n > 1 ? thick - 3 : thick
      const paint = m.paint(si, c)
      const ink = forecast ? paint.faintInk : paint.ink
      const box = { x: cx - w / 2, y: Math.min(y(v), y(0)), w, h: Math.abs(y(v) - y(0)) }
      bars += bar(box.x, box.y, box.w, box.h, paint, forecast)
      marks.push({ box, ink })
      if (!labelled) return
      const text = format(v)
      const lit = m.hasHighlight && m.isLit(si, c)
      const w2 = textWidth(text, fit.size, 600)
      // A label wider than the last column does not leave the chart.
      const lx = Math.min(cx, width - w2 / 2)
      const boxAt = (cy: number): Box => ({
        x: lx - w2 / 2,
        y: cy - fit.size / 2,
        w: w2,
        h: fit.size,
      })
      const free = (cy: number) => !levels.some((l) => touches(boxAt(cy), l))
      // A reference line may run through the usual place: go inside the column.
      const outside = v < 0 ? y(v) + LABEL_ROOM / 2 : y(v) - LABEL_ROOM / 2
      const inside = v < 0 ? y(v) - fit.size / 2 - 9 : y(v) + fit.size / 2 + 9
      const moved = !free(outside) && free(inside) && box.h > fit.size + 18 && w2 <= w - 8
      const ly = moved ? inside : outside
      labels.push({
        box: boxAt(ly),
        priority:
          (lit ? 4 : 0) +
          (ci === categories.length - 1 ? 2 : 0) +
          (ci === 0 || m.noteFor(c) ? 1 : 0) +
          (Math.abs(v) === extreme ? 1 : 0),
        svg: label(lx, ly, text, {
          size: fit.size,
          weight: 600,
          anchor: 'middle',
          fill: moved ? ink : undefined,
          opacity: m.hasHighlight && !lit && !moved ? 0.75 : undefined,
          halo: showAxis && !moved,
        }),
      })
    })
    const own = notes[ci]
    if (own) {
      const at = y(peak(ci)) - (labelled ? LABEL_ROOM : 6)
      callouts += own.draw(x.center(ci), at, width)
      noteBoxes.push(own.box(x.center(ci), at, width))
    }
  })
  // Dense charts keep only the labels that carry the story; the axis that
  // appears in that case covers the rest.
  const chosen = fit.all ? labels : labels.filter((l) => l.priority > 0)
  const kept = declutter(chosen, noteBoxes, 3)
  const text = [...kept.map((l) => l.box), ...noteBoxes]
  const refs = drawReferences(m, y, {
    span: [axis.width, right],
    edges: [plotTop, bottom],
    text,
    marks: [...marks, ...head.legs(top.height, x.center, (i) => y(peak(i)))],
    margin,
  })
  if (!refs) return drawColumn(m, referenceMargin(m))

  const above = (i: number) =>
    Math.min(
      y(0),
      ...text.concat(marks.map((k) => k.box)).flatMap((b) => {
        const cx = x.center(i)
        return b.x < cx + x.size / 2 && b.x + b.w > cx - x.size / 2 ? [b.y] : []
      }),
    )
  return {
    height,
    insets,
    body: [
      top.svg,
      drawValueAxis(m, axis, y, right),
      bars,
      baseline(axis.width, y(0), right, y(0)),
      refs.lines,
      head.draw(
        top.height,
        x.center,
        above,
        x.center(m.forecastFrom) - x.step / 2,
        bottom,
        right,
        text,
      ),
      callouts,
      kept.map((l) => l.svg).join(''),
      refs.names,
      cats.draw(x.center, bottom + under),
      side?.draw(
        right + margin + 24,
        items.map((_, i) => plotTop + 14 + i * 34),
        plotTop,
        bottom,
      ),
    ].join(''),
  }
}

export const drawStackedColumn = (m: ChartModel, margin = 0): Drawing => {
  const { width, height, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const named = series.length > 1 && mode !== 'none'
  const top = named && mode === 'top' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = named && mode !== 'top' ? sideLegend(items, width * 0.28) : undefined

  const totals = categories.map((_, i) => totalAt(series, i))
  const showAxis = m.block.y_axis?.show ?? !m.showLabels
  const axis = valueAxis(m, withReferences(m, totals), { show: showAxis, zero: true })
  // The names start right at the last column, so the empty half of its slot may
  // lie under them. Their right end, not the slot, meets the edge of the chart.
  const layout = (end: number) => band(categories.length, axis.width, end, 0.68, 100 + width * 0.09)
  const nameRoom = side ? side.width + NAME_GAP : 0
  let right = width - nameRoom - margin
  if (side && !margin) {
    const spare = (end: number) => (layout(end).step - layout(end).size) / 2
    for (let i = 0; i < 8; i++) right = width - nameRoom + spare(right)
  }
  const x = layout(right)
  const legendX = width - nameRoom + NAME_GAP
  // Lines stop short of the names.
  const plotRight = side && !margin ? legendX - NAME_GAP / 2 : right
  const cats = categoryAxis(m, x.step, width)
  const head = headRows(m)
  const insets = { top: 0, bottom: cats.height }
  const bottom = height - Math.max(insets.bottom, m.reserve.bottom)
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
    return text
      ? note(text, noteRoom(m, i, totals, x.step), m.noteInk(c), showAxis, showTotals)
      : undefined
  })
  const [lo, hi] = axis.domain
  const above = showTotals ? LABEL_ROOM : 6
  const plotTop = fitStart(
    bottom,
    top.height + head.height + (showAxis ? 10 : 0),
    totals.map((t, i) => ({ share: (t - lo) / (hi - lo), room: above + (notes[i]?.height ?? 0) })),
  )
  const y = linear([lo, hi], [bottom, plotTop])

  // One size for all parts. When the widest does not fit its column none is
  // printed: a chart with labels on a few parts looks broken.
  const parts = series.flatMap((s) => s.values.map((v) => format(v ?? 0)))
  const partSize = Math.min(
    FONT.value,
    (FONT.value * (x.size - 8)) / (widest(parts, FONT.value, 600) || 1),
  )

  let bars = ''
  let writing = ''
  const text: Box[] = []
  const marks: { box: Box; ink: string }[] = []
  const lastMid: number[] = []
  categories.forEach((c, ci) => {
    const cx = x.center(ci)
    const forecast = ci >= m.forecastFrom
    let level = 0
    series.forEach((s, si) => {
      const v = s.values[ci] ?? 0
      const y1 = y(level)
      const y2 = y(level + v)
      level += v
      if (ci === categories.length - 1) lastMid[si] = (y1 + y2) / 2
      if (v <= 0) return
      const paint = m.paint(si, c)
      const ink = forecast ? paint.faintInk : paint.ink
      // A hairline of background separates segments; the bottom one sits on
      // the baseline untouched.
      const gap = level - v > 0 ? 2.5 : 0
      const h = y1 - y2 - gap
      bars += bar(cx - x.size / 2, y2, x.size, Math.max(1, h), paint, forecast)
      marks.push({ box: { x: cx - x.size / 2, y: y2, w: x.size, h: Math.max(1, h) }, ink })
      const value = format(v)
      const size = Math.min(partSize, Math.max(FONT.min, h - 6))
      const w = textWidth(value, size, 600)
      if (m.showLabels && partSize >= FONT.min && h >= size + 4) {
        writing += label(cx, y2 + h / 2, value, { size, weight: 600, anchor: 'middle', fill: ink })
        text.push({ x: cx - w / 2, y: y2 + h / 2 - size / 2, w, h: size })
      }
    })
    const total = totals[ci] as number
    if (showTotals) {
      const w = textWidth(totalTexts[ci] as string, FONT.total, 700)
      const cy = y(total) - LABEL_ROOM / 2
      writing += label(cx, cy, totalTexts[ci] as string, {
        size: FONT.total,
        weight: 700,
        anchor: 'middle',
      })
      text.push({ x: cx - w / 2, y: cy - FONT.total / 2, w, h: FONT.total })
    }
    const own = notes[ci]
    if (own) {
      writing += own.draw(cx, y(total) - above, width)
      text.push(own.box(cx, y(total) - above, width))
    }
  })
  const refs = drawReferences(m, y, {
    span: [axis.width, plotRight],
    edges: [plotTop, bottom],
    text,
    marks: [...marks, ...head.legs(top.height, x.center, (i) => y(totals[i] as number))],
    margin,
  })
  if (!refs) return drawStackedColumn(m, referenceMargin(m))

  return {
    height,
    insets,
    body: [
      top.svg,
      drawValueAxis(m, axis, y, plotRight),
      bars,
      baseline(axis.width, y(0), plotRight, y(0)),
      refs.lines,
      head.draw(
        top.height,
        x.center,
        (i) => y(totals[i] as number) - above - (notes[i]?.height ?? 0),
        x.center(m.forecastFrom) - x.step / 2,
        bottom,
        plotRight,
        text,
      ),
      writing,
      refs.names,
      cats.draw(x.center, bottom),
      side?.draw(legendX, lastMid, Math.min(plotTop, lastMid.at(-1) as number) - 16, bottom),
    ].join(''),
  }
}
