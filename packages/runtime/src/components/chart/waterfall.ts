import { makeFormat } from './format.js'
import { categoryAxis, drawValueAxis, fitStart, note, noteRoom, valueAxis } from './frame.js'
import type { ChartModel, Drawing } from './model.js'
import type { Paint } from './paint.js'
import { band, linear } from './scale.js'
import { FONT, baseline, label, line, rect, widest } from './svg.js'

export interface WaterfallStep {
  from: number
  to: number
  total: boolean
}

/** Turn deltas, totals and "total" markers into floating bars. */
export const waterfallSteps = (
  values: readonly (number | null | 'total')[],
  totals: readonly number[] = [],
): WaterfallStep[] => {
  let level = 0
  return values.map((v, i) => {
    if (v === 'total') return { from: 0, to: level, total: true }
    if (totals.includes(i)) {
      if (v !== null) level = v
      return { from: 0, to: level, total: true }
    }
    const from = level
    level += v ?? 0
    // Avoid 0.30000000000000004 style labels.
    level = Number(level.toPrecision(12))
    return { from, to: level, total: false }
  })
}

const ROOM = FONT.value + 11

/**
 * Totals carry the brand color, steps a quieter hue that takes no side. Red is
 * for the direction the author did not call favorable. A highlight works as in
 * every other chart: primary for the subject, grey for the rest. With only
 * totals in it the steps have nothing to step back for and keep their colors.
 */
const stepPaint = (m: ChartModel, steps: readonly WaterfallStep[]): ((i: number) => Paint) => {
  const { palette, block, categories, hasHighlight } = m
  const isLit = (i: number) => m.isLit(0, categories[i] as string)
  const totalsLit = hasHighlight && steps.every((s, i) => s.total || !isLit(i))
  return (i) => {
    const s = steps[i] as WaterfallStep
    const tone = block.tones?.[categories[i] as string]
    if (tone) return palette.tone(tone)
    const lit = hasHighlight && isLit(i)
    if (s.total) {
      if (hasHighlight) return lit ? palette.tone('primary') : palette.neutral(2)
      return i > 0 && i < steps.length - 1 ? palette.subtotal() : palette.tone('primary')
    }
    const up = s.to >= s.from
    if (hasHighlight && !lit && !totalsLit) return palette.neutral(up ? 0 : 1)
    const good = block.favorable && up === (block.favorable === 'increase')
    if (block.favorable && !good) return palette.bad()
    if (lit) return palette.tone('primary')
    return up || good ? palette.rise() : palette.fall()
  }
}

export const drawWaterfall = (m: ChartModel): Drawing => {
  const { width, height, categories } = m
  const steps = waterfallSteps(m.block.series?.[0]?.values ?? [], m.block.totals)
  const delta = (s: WaterfallStep) => (s.total ? s.to : s.to - s.from)
  const format = makeFormat(m.block.unit, steps.map(delta))
  const texts = steps.map((s) => format(delta(s), { signed: !s.total }))

  const showAxis = m.block.y_axis?.show ?? !m.showLabels
  const levels = steps.flatMap((s) => [s.from, s.to])
  const axis = valueAxis(m, levels, { show: showAxis, zero: true })
  const x = band(categories.length, axis.width, width, 0.72, 90 + width * 0.08)
  const cats = categoryAxis(m, x.step, width)
  const [lo, hi] = axis.domain
  const under = levels.some((v) => v < 0) && m.showLabels ? ROOM : 0
  const bottom = height - cats.height - under
  const need = widest(texts, FONT.value, 600)
  const size = Math.max(
    FONT.min - 2,
    Math.min(FONT.value, (FONT.value * (x.step - 4)) / (need || 1)),
  )
  const peaks = steps.map((s) => Math.max(s.from, s.to))
  const notes = categories.map((c, i) => {
    const text = m.noteFor(c)
    return text
      ? note(
          text,
          noteRoom(m, i, peaks, x.step),
          steps[i]?.total ? m.noteInk(c) : undefined,
          showAxis,
          m.showLabels,
        )
      : undefined
  })
  const plotTop = fitStart(
    bottom,
    showAxis ? 10 : 0,
    steps.map((s, i) => ({
      share: (Math.max(s.from, s.to) - lo) / (hi - lo),
      room: (m.showLabels ? ROOM : 6) + (notes[i]?.height ?? 0),
    })),
  )
  const y = linear([lo, hi], [bottom, plotTop])

  let body = drawValueAxis(m, axis, y, width)
  let labels = ''
  const paintOf = stepPaint(m, steps)
  steps.forEach((s, i) => {
    const c = categories[i] as string
    const cx = x.center(i)
    const up = s.to >= s.from
    const upper = y(Math.max(s.from, s.to))
    const lower = y(Math.min(s.from, s.to))
    const lit = !m.hasHighlight || m.isLit(0, c)
    if (i < steps.length - 1) {
      body += line(cx + x.size / 2, y(s.to), x.center(i + 1) - x.size / 2, y(s.to), {
        opacity: 0.45,
      })
    }
    body += rect(cx - x.size / 2, upper, x.size, Math.max(2, lower - upper), paintOf(i).css)
    // Falling steps read best labelled below, as long as the label stays clear
    // of the baseline.
    const below = !up && (s.total || lower + ROOM <= y(0) || s.to < 0)
    const crossing = below && lower > y(0) && under === 0
    if (m.showLabels) {
      const ly = below && !crossing ? lower + ROOM / 2 : upper - ROOM / 2
      labels += label(cx, ly, texts[i] as string, {
        size,
        weight: s.total ? 700 : 600,
        anchor: 'middle',
        opacity: lit ? undefined : 0.75,
      })
    }
    const lift = m.showLabels && !below ? ROOM : 6
    labels += notes[i]?.draw(cx, upper - lift, width) ?? ''
  })
  body += baseline(axis.width, y(0), width, y(0))
  return { height, body: body + labels + cats.draw(x.center, bottom + under) }
}
