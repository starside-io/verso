import {
  dashed,
  forecastName,
  legendItems,
  references,
  sideLegend,
  tickFormat,
  topLegend,
  withReferences,
} from './frame.js'
import { type Box, overlaps } from './labels.js'
import { type ChartModel, type Drawing, type Insets, totalAt } from './model.js'
import { band, linear, snugTicks } from './scale.js'
import { FONT, LINE, bar, baseline, label, line, lines, widest } from './svg.js'
import { textWidth, wrap } from './text.js'

const PAD = 10
/** Between a value and its note, bridged by a short line: it is not a second value. */
const NOTE_GAP = 46
/** Most of the width the names may take: on one line, and when they wrap anyway. */
const NAME_SHARE = 0.46
const WRAPPED_SHARE = 0.36

/** Horizontal bars, grouped or stacked. `nameRows` hold the reference names. */
const drawHorizontal = (m: ChartModel, stacked: boolean, nameRows = 1): Drawing => {
  const { width, categories, series, format } = m
  const items = legendItems(m)
  const mode = m.block.legend ?? 'auto'
  const wantsLegend = series.length > 1 && mode !== 'none'
  const top = wantsLegend && mode !== 'right' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = wantsLegend && mode === 'right' ? sideLegend(items, width * 0.26) : undefined
  const right = width - (side ? side.width + 24 : 0)

  const axisRow = (m.block.y_axis?.show ?? !m.showLabels) ? 34 : 0
  // Names of reference lines run along the top, above the first bar.
  const referenceRow = m.block.reference_lines?.length ? 34 + (nameRows - 1) * 28 : 0
  const lanes = stacked ? 1 : series.length
  // Few rows get thicker bars, up to the point where they stop reading as bars.
  const ideal = lanes > 1 ? 60 + lanes * 58 : 176
  const insets: Insets = { top: top.height + referenceRow, bottom: axisRow }
  const plotTop = Math.max(insets.top, m.reserve.top)
  const foot = Math.max(insets.bottom, m.reserve.bottom)
  const available = m.height - plotTop - foot
  const plotH = m.fixed ? available : Math.min(available, categories.length * ideal)
  const height = plotTop + plotH + foot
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
  // The column is as wide as the longest name, so that names stay on one line
  // where the bars can spare the room.
  const full = categories.map((c, i) => (i >= m.forecastFrom ? forecastName(c) : c))
  const longest = widest(full, catSize, 600)
  const nameRoom = longest <= width * NAME_SHARE ? longest : width * WRAPPED_SHARE
  const names = full.map((name, i) =>
    wrap(name, nameRoom, catSize, maxLines, strong(categories[i] as string) ? 600 : 400),
  )
  const gutter = widest(names.flat(), catSize, 600) + 18

  const totals = categories.map((_, i) => totalAt(series, i))
  const values = stacked
    ? totals
    : series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const extent = withReferences(m, values)
  const refs = references(m)
  let lo = Math.min(0, m.block.y_axis?.min ?? 0, ...extent)
  let hi = m.block.y_axis?.max ?? Math.max(0, ...extent)
  if (lo === hi) hi = 1
  const ticks = axisRow ? snugTicks(lo, hi, 4) : []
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
  const endWeight = stacked ? 700 : 600
  const endWidth = (v: number) => (endLabels ? textWidth(format(v), size, endWeight) + PAD : 0)
  const notes = categories.map((c) => {
    const text = m.noteFor(c)
    return text ? wrap(text, width * 0.24, FONT.note, 2, 600) : undefined
  })
  const noteWidth = (i: number) =>
    notes[i] ? widest(notes[i] as string[], FONT.note, 600) + NOTE_GAP : 0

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
  let writing = ''
  const text: Box[] = []
  const marks: { box: Box; ink: string }[] = []
  const levels = refs.map((r) => x(r.value))
  const crossed = (b: Box) => levels.some((l) => l > b.x - 6 && l < b.x + b.w + 6)
  // Once a line pushes one label inside its bar, every shorter bar follows: two
  // places for the same kind of number look like a mistake.
  const innerSize = Math.min(size, lane - 3)
  const inward =
    stacked || !endLabels || innerSize < FONT.min
      ? 0
      : Math.max(
          0,
          ...values
            .filter((v) => v > 0)
            .filter((v) =>
              crossed({ x: x(v) + PAD, y: 0, w: textWidth(format(v), size, 600), h: 0 }),
            )
            .map((v) => v + 1e-9),
        )
  const valueSize = Math.min(inward > 0 ? innerSize : size, m.reserve.labels ?? size)
  if (!stacked && endLabels) insets.labels = valueSize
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
    const forecast = ci >= m.forecastFrom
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
        const ink = forecast ? paint.faintInk : paint.ink
        const box = { x: x1, y: cy - rows.size / 2, w: Math.max(1, w), h: rows.size }
        body += bar(box.x, box.y, box.w, box.h, paint, forecast)
        marks.push({ box, ink })
        const value = format(v)
        const inner = Math.min(FONT.value, Math.max(FONT.min, rows.size - 6))
        const wide = textWidth(value, inner, 600)
        if (m.showLabels && wide <= w - 10 && rows.size >= inner) {
          text.push({ x: x1 + w / 2 - wide / 2, y: cy - inner / 2, w: wide, h: inner })
          writing += label(x1 + w / 2, cy, value, {
            size: inner,
            weight: 600,
            anchor: 'middle',
            fill: ink,
          })
        }
      })
      end = x(level)
      if (endLabels && series.length > 1) {
        // A total that would sit on a reference line moves just past it.
        const at = (left: number): Box => ({ x: left, y: cy, w: endWidth(level) - PAD, h: size })
        const hit = levels.find((l) => l >= end && l < end + endWidth(level) + 6)
        const past = hit === undefined ? undefined : hit + PAD
        const left = past !== undefined && !crossed(at(past)) ? past : end + PAD
        writing += label(left, cy, format(level), { size, weight: endWeight })
        end = left - PAD
        text.push({ x: left, y: cy - size / 2, w: endWidth(level) - PAD, h: size })
        end += endWidth(level)
      }
    } else {
      series.forEach((s, si) => {
        const v = s.values[ci]
        if (v === null || v === undefined) return
        const y = cy - rows.size / 2 + si * (lane + 3)
        const paint = m.paint(si, c)
        const ink = forecast ? paint.faintInk : paint.ink
        const box = { x: Math.min(x(0), x(v)), y, w: Math.abs(x(v) - x(0)), h: lane }
        body += bar(box.x, box.y, box.w, box.h, paint, forecast)
        marks.push({ box, ink })
        let labelEnd = 0
        if (endLabels) {
          const lit = !m.hasHighlight || m.isLit(si, c)
          const value = format(v)
          const w = textWidth(value, valueSize, 600)
          const place = (left: number): Box => ({
            x: left,
            y: y + (lane - valueSize) / 2,
            w,
            h: valueSize,
          })
          const outside = place(v < 0 ? x(v) - PAD - w : x(v) + PAD)
          const within = place(v < 0 ? x(v) + PAD : x(v) - PAD - w)
          // A reference line just past the end of the bar: the label goes inside,
          // or behind the line where the bar is too short or too thin for it.
          const fits = !crossed(within) && box.w > w + 2 * PAD && innerSize >= FONT.min
          const moved = fits && (crossed(outside) || (v > 0 && v < inward))
          const hit = v > 0 ? levels.filter((l) => l > x(v) && l < outside.x + w + 6) : []
          const behind = place(Math.max(...hit) + PAD)
          const passes = hit.length > 0 && !crossed(behind) && behind.x + w <= right
          const at = moved ? within : passes ? behind : outside
          writing += label(v < 0 !== moved ? at.x + w : at.x, y + lane / 2, value, {
            size: valueSize,
            weight: 600,
            anchor: v < 0 !== moved ? 'end' : 'start',
            fill: moved ? ink : undefined,
            opacity: lit || moved ? undefined : 0.75,
          })
          text.push(at)
          labelEnd = at.x + w
        }
        if (v >= 0) end = Math.max(end, x(v) + endWidth(v), labelEnd)
      })
    }
    const own = notes[ci]
    if (own) {
      writing += line(end + 10, cy, end + NOTE_GAP - 8, cy, { opacity: 0.55, width: 2 })
      writing += lines(end + NOTE_GAP, cy, own, {
        size: FONT.note,
        weight: 600,
        fill: m.noteInk(c),
      })
      const h = own.length * FONT.note * LINE
      text.push({ x: end + 10, y: cy - h / 2, w: widest(own, FONT.note, 600) + NOTE_GAP - 10, h })
    }
  })
  body += baseline(x(0), plotTop, x(0), plotBottom)
  if (m.forecastFrom < categories.length) {
    const at = plotTop + rows.step * m.forecastFrom
    body += line(0, at, right, at, { opacity: 0.4 })
    const w = textWidth('Forecast', FONT.note, 600)
    const box = { x: right - w, y: at + 8, w, h: FONT.note }
    if (![...text, ...marks.map((k) => k.box)].some((o) => overlaps(box, o, 6))) {
      writing += label(right, at + 8 + FONT.note / 2, 'Forecast', {
        size: FONT.note,
        weight: 600,
        anchor: 'end',
        opacity: 0.8,
      })
    }
  }
  const taken: Box[] = []
  for (const [i, ref] of refs.entries()) {
    const at = levels[i] as number
    const w = textWidth(ref.text, FONT.note, 600)
    const left = Math.max(0, Math.min(right - w, at - w / 2))
    let row = 0
    const box = () => ({ x: left, y: plotTop - 32 - row * 28, w, h: FONT.note })
    while (taken.some((t) => overlaps(box(), t, 12)) && row < 2) row++
    // Names that would run into each other need another row.
    if (row >= nameRows) return drawHorizontal(m, stacked, row + 1)
    const own = box()
    taken.push(own)
    writing += label(left, own.y + FONT.note / 2, ref.text, {
      size: FONT.note,
      weight: 600,
      fill: ref.fill,
    })
    body += dashed(
      ref,
      at,
      [own.y + FONT.note + 8, plotBottom],
      [...text, ...taken]
        .filter((b) => at > b.x - 6 && at < b.x + b.w + 6)
        .map((b) => ({ from: b.y - 5, to: b.y + b.h + 5 })),
      marks
        .filter(({ box: b }) => at > b.x && at < b.x + b.w)
        .map(({ box: b, ink }) => ({ from: b.y, to: b.y + b.h, ink })),
      true,
    )
  }
  if (axisRow) body += line(x(lo), plotBottom, x(hi), plotBottom, { opacity: 0.2 })
  body +=
    side?.draw(
      right + 24,
      items.map((_, i) => plotTop + 16 + i * 34),
      plotTop,
      plotBottom,
    ) ?? ''
  return { height, insets, body: body + writing }
}

export const drawBar = (m: ChartModel): Drawing => drawHorizontal(m, false)
export const drawStackedBar = (m: ChartModel): Drawing => drawHorizontal(m, true)
