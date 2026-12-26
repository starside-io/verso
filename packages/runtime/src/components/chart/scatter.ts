import type { ChartPoint } from '@starside-io/verso-schema'
import { tickFormat } from './frame.js'
import { type Box, overlaps } from './labels.js'
import { type ChartModel, type Drawing, asList } from './model.js'
import { GAP } from './paint.js'
import { linear, niceTicks } from './scale.js'
import { FONT, LINE, baseline, gridline, label, lines, n, widest } from './svg.js'
import { textWidth, truncate, wrap } from './text.js'

const axisFor = (
  data: readonly number[],
  axis: { min?: number | null; max?: number | null } | undefined,
  count: number,
  bubbles: boolean,
) => {
  const lo = axis?.min ?? Math.min(...data)
  const hi = axis?.max ?? Math.max(...data)
  const ticks = niceTicks(lo, hi, count)
  // Keep points (bubbles above all) off the frame. Zero stays the floor.
  const step = (ticks[1] as number) - (ticks[0] as number)
  const margin = step * (bubbles ? 0.4 : 0.1)
  if (axis?.min == null && ticks[0] !== 0 && lo - (ticks[0] as number) < margin) {
    ticks.unshift(Number(((ticks[0] as number) - step).toPrecision(12)))
  }
  if (axis?.max == null && (ticks.at(-1) as number) - hi < margin) {
    ticks.push(Number(((ticks.at(-1) as number) + step).toPrecision(12)))
  }
  const domain: [number, number] = [
    axis?.min ?? (ticks[0] as number),
    axis?.max ?? (ticks.at(-1) as number),
  ]
  return { domain, ticks: ticks.filter((t) => t >= domain[0] - 1e-9 && t <= domain[1] + 1e-9) }
}

export const drawScatter = (m: ChartModel): Drawing => {
  const { width, height } = m
  const points: ChartPoint[] = m.block.points ?? []
  const lit = new Set(asList(m.block.highlight?.category))
  const bubbles = points.some((p) => p.size)
  const isLit = (p: ChartPoint) => !!p.label && lit.has(p.label)

  const xAxis = axisFor(
    points.map((p) => p.x),
    m.block.x_axis,
    width < 800 ? 4 : 6,
    bubbles,
  )
  const yAxis = axisFor(
    points.map((p) => p.y),
    m.block.y_axis,
    height < 460 ? 4 : 5,
    bubbles,
  )
  const fx = tickFormat(m.block.x_axis?.unit, xAxis.ticks)
  const fy = tickFormat(m.block.y_axis?.unit ?? m.block.unit, yAxis.ticks)
  const showX = m.block.x_axis?.show !== false
  const showY = m.block.y_axis?.show !== false

  const topTitle = m.block.y_axis?.label
  const bottomTitle = m.block.x_axis?.label
  const left = showY
    ? widest(
        yAxis.ticks.map((t) => fy(t)),
        FONT.axis,
      ) + 16
    : 4
  const right = width - 4
  const top = topTitle ? 44 : 14
  const bottom = height - (showX ? 38 : 8) - (bottomTitle ? FONT.axis * LINE + 6 : 0)
  const x = linear(xAxis.domain, [left, right])
  const y = linear(yAxis.domain, [bottom, top])

  let body = ''
  if (topTitle) {
    body += label(0, 12, truncate(topTitle, width, FONT.axis, 600), {
      size: FONT.axis,
      weight: 600,
      opacity: 0.8,
    })
  }
  if (bottomTitle) {
    body += label(right, height - FONT.axis / 2 - 2, truncate(bottomTitle, right, FONT.axis, 600), {
      size: FONT.axis,
      weight: 600,
      anchor: 'end',
      opacity: 0.8,
    })
  }
  for (const t of yAxis.ticks) {
    if (m.block.y_axis?.gridlines !== false && y(t) < bottom - 1)
      body += gridline(left, y(t), right)
    if (showY) {
      body += label(left - 12, y(t), fy(t), { size: FONT.axis, anchor: 'end', opacity: 0.75 })
    }
  }
  if (showX) {
    // The outer labels align with the ends of the axis, so they neither stick
    // out of the plot nor run into the lowest label of the other axis.
    for (const t of xAxis.ticks) {
      const at = x(t)
      const half = textWidth(fx(t), FONT.axis) / 2
      const anchor = at - half < left ? 'start' : at + half > right ? 'end' : 'middle'
      body += label(at, bottom + 24, fx(t), { size: FONT.axis, anchor, opacity: 0.75 })
    }
  }
  body += baseline(left, bottom, right, bottom)

  const maxSize = Math.max(0, ...points.map((p) => p.size ?? 0))
  const bubble = Math.min(width, height) * 0.075
  const radius = (p: ChartPoint) =>
    maxSize && p.size ? Math.max(7, bubble * Math.sqrt(p.size / maxSize)) : 10
  const discs = points.map((p): Box => {
    const r = radius(p)
    return { x: x(p.x) - r, y: y(p.y) - r, w: 2 * r, h: 2 * r }
  })

  // Big bubbles at the back, highlighted points on top.
  const order = points
    .map((_, i) => i)
    .sort(
      (a, b) =>
        Number(isLit(points[a]!)) - Number(isLit(points[b]!)) ||
        radius(points[b]!) - radius(points[a]!),
    )
  for (const i of order) {
    const p = points[i] as ChartPoint
    const paint = lit.size && !isLit(p) ? m.palette.neutral(2) : m.palette.tone('primary')
    body += `<circle cx="${n(x(p.x))}" cy="${n(y(p.y))}" r="${n(radius(p))}" fill="${paint.css}" fill-opacity="${maxSize ? 0.8 : 0.95}" stroke="${GAP}" stroke-width="2"/>`
  }

  const taken: Box[] = []
  const place = (rows: string[], size: number, i: number, pad = 0) => {
    const w = widest(rows, size, 600)
    const h = rows.length * size * LINE
    const d = discs[i] as Box
    const cx = d.x + d.w / 2
    const cy = d.y + d.h / 2
    const spots: { x: number; y: number; anchor: 'start' | 'middle' | 'end' }[] = [
      { x: d.x + d.w + 7 + pad, y: cy, anchor: 'start' },
      { x: d.x - 7 - pad, y: cy, anchor: 'end' },
      { x: cx, y: d.y - h / 2 - 3 - pad, anchor: 'middle' },
      { x: cx, y: d.y + d.h + h / 2 + 3 + pad, anchor: 'middle' },
    ]
    for (const s of spots) {
      const bx = s.anchor === 'start' ? s.x : s.anchor === 'end' ? s.x - w : s.x - w / 2
      const box = { x: bx, y: s.y - h / 2, w, h }
      const inside = bx >= left && bx + w <= width && box.y >= top - 8 && box.y + h <= bottom - 2
      const clear =
        !discs.some((o, k) => k !== i && overlaps(box, o, 1)) &&
        !taken.some((o) => overlaps(box, o, 3))
      if (inside && clear) {
        taken.push(box)
        return s
      }
    }
    return undefined
  }

  // Labels are placed most important first and dropped when nothing is free.
  const ranked = [...order].sort(
    (a, b) =>
      Number(isLit(points[b]!)) - Number(isLit(points[a]!)) ||
      (points[b]!.size ?? 0) - (points[a]!.size ?? 0) ||
      a - b,
  )
  for (const i of ranked) {
    const p = points[i] as ChartPoint
    if (!p.label) continue
    const own = m.noteFor(p.label)
    const strong = isLit(p) || !!own
    if (!m.showLabels && !strong) continue
    const notes = own ? wrap(own, 240, FONT.axis, 2, 600) : []
    const rows = [truncate(p.label, width * 0.3, FONT.axis, 600), ...notes]
    const spot = place(rows, FONT.axis, i)
    if (!spot) continue
    rows.forEach((row, k) => {
      const ry = spot.y + (k - (rows.length - 1) / 2) * FONT.axis * LINE
      body += lines(spot.x, ry, [row], {
        size: FONT.axis,
        anchor: spot.anchor,
        weight: strong ? 600 : undefined,
        opacity: strong ? undefined : 0.8,
        fill: k > 0 ? m.noteInk(p.label as string) : undefined,
        halo: true,
      })
    })
  }
  return { height, body }
}
