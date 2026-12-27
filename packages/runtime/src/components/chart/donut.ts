import { parseUnit } from './format.js'
import { sideLegend, topLegend } from './frame.js'
import { spread } from './labels.js'
import type { ChartModel, Drawing } from './model.js'
import type { Paint } from './paint.js'
import { FONT, LINE, label, lines, n } from './svg.js'
import { textWidth, wrap } from './text.js'

export interface Slice {
  name: string
  value: number
  lit: boolean
  other?: boolean
}

const MAX_SLICES = 6

/** Fold the smallest slices into "Other" so the ring stays readable. */
export const foldSlices = (slices: readonly Slice[]): Slice[] => {
  const present = slices.filter((s) => s.value > 0)
  if (present.length <= MAX_SLICES) return present
  const ranked = [...present].sort((a, b) => Number(b.lit) - Number(a.lit) || b.value - a.value)
  const keep = new Set(ranked.slice(0, MAX_SLICES - 1))
  const rest = present.filter((s) => !keep.has(s))
  return [
    ...present.filter((s) => keep.has(s)),
    { name: 'Other', value: rest.reduce((sum, s) => sum + s.value, 0), lit: false, other: true },
  ]
}

const arc = (cx: number, cy: number, r: number, inner: number, a0: number, a1: number): string => {
  const at = (radius: number, a: number) =>
    `${n(cx + radius * Math.sin(a))} ${n(cy - radius * Math.cos(a))}`
  if (a1 - a0 > Math.PI * 2 - 1e-6) {
    const ring = (radius: number, sweep: 0 | 1) =>
      `M${at(radius, 0)}A${radius} ${radius} 0 1 ${sweep} ${at(radius, Math.PI)}A${radius} ${radius} 0 1 ${sweep} ${at(radius, 0)}Z`
    return `${ring(r, 1)}${ring(inner, 0)}`
  }
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M${at(r, a0)}A${n(r)} ${n(r)} 0 ${large} 1 ${at(r, a1)}L${at(inner, a1)}A${n(inner)} ${n(inner)} 0 ${large} 0 ${at(inner, a0)}Z`
}

export const drawDonut = (m: ChartModel): Drawing => {
  const { width, height, format, palette } = m
  const values = m.series[0]?.values ?? []
  const slices = foldSlices(
    m.categories.map((name, i) => ({
      name,
      value: values[i] ?? 0,
      lit: m.hasHighlight && m.isLit(0, name),
    })),
  )
  const total = slices.reduce((sum, s) => sum + s.value, 0)
  const share = (v: number) => `${Math.round((v / total) * 100)}%`
  const isShare = parseUnit(m.block.unit).suffix.trim() === '%'

  let greys = 0
  let hues = 0
  const paints: Paint[] = slices.map((s) => {
    if (m.hasHighlight && !s.lit) return palette.neutral(greys++)
    if (s.other) return palette.neutral(1)
    return palette.compose(hues++)
  })

  const mode = m.block.legend ?? 'auto'
  const items = slices.map((s, i) => ({
    name: `${s.name} ${format(s.value)}`,
    paint: paints[i] as Paint,
    strong: s.lit,
  }))
  const top = mode === 'top' ? topLegend(items, width) : { svg: '', height: 0 }
  const side = mode === 'right' ? sideLegend(items, width * 0.45) : undefined
  const direct = mode === 'auto' || mode === 'none'

  // Rows for the labels around the ring: name on top, value underneath.
  const maxText = direct ? Math.min(width * 0.3, 330) : 0
  const caption = (s: Slice) =>
    isShare ? format(s.value) : `${format(s.value)} (${share(s.value)})`
  const rows = slices.map((s) =>
    wrap(s.name, maxText || width, FONT.category, 2, s.lit ? 600 : 400),
  )
  const avail = height - top.height
  // A label stands on the side its slice points to.
  let turned = 0
  const isRight = slices.map((s) => {
    turned += s.value
    return Math.sin(((turned - s.value / 2) / total) * Math.PI * 2) >= 0
  })
  // Each side of the ring gets the room its own labels need, so that the widest
  // label on either side ends at the edge of the chart.
  const textRoom = (onRight: boolean) => {
    if (!direct) return 0
    const widths = slices.flatMap((s, i) =>
      isRight[i] === onRight
        ? [
            ...(rows[i] as string[]).map((r) => textWidth(r, FONT.category, s.lit ? 600 : 400)),
            m.showLabels ? textWidth(caption(s), FONT.value, 700) : 0,
          ]
        : [],
    )
    return widths.length ? Math.max(...widths) + 46 : 0
  }
  const roomLeft = textRoom(false)
  const roomRight = textRoom(true)
  const r = Math.min(
    avail / 2 - (direct ? 26 : 4),
    (width - (side ? side.width + 48 : 0) - roomLeft - roomRight) / 2,
  )
  // Names around the ring leave no ring in a narrow column: list them on top.
  if (direct && r < Math.min(width, height) * 0.27) {
    return drawDonut({ ...m, block: { ...m.block, legend: 'top' } })
  }
  const inner = r * 0.62
  const cx = side ? (width - side.width - 48 - 2 * r) / 2 + r : (width + roomLeft - roomRight) / 2
  const cy = top.height + avail / 2

  let body = top.svg
  let angle = 0
  const placed = slices.map((s, i) => {
    const a0 = angle
    angle += (s.value / total) * Math.PI * 2
    body += `<path d="${arc(cx, cy, r, inner, a0, angle)}" fill="${paints[i]?.css}" stroke="var(--color-background, var(--color-classic))" stroke-width="${slices.length > 1 ? 3 : 0}"/>`
    const mid = (a0 + angle) / 2
    return { mid, right: isRight[i] as boolean, y: cy - (r + 20) * Math.cos(mid) }
  })

  // Centre: the highlighted share, else the total unless it is a plain 100%.
  const lit = slices.filter((s) => s.lit)
  const hero = lit.length ? lit.reduce((sum, s) => sum + s.value, 0) : total
  const trivial = isShare && !lit.length && Math.abs(total - 100) < 0.6
  const heroText = lit.length ? (isShare ? format(hero) : share(hero)) : format(hero)
  const under = lit.length
    ? lit.length === 1
      ? (lit[0] as Slice).name
      : ''
    : m.series[0]?.name || (trivial ? '' : 'Total')
  const heroSize = Math.min(64, (inner * 1.35 * 64) / Math.max(1, textWidth(heroText, 64, 700)))
  // A long name is left out: the label next to the ring already says it.
  const wrapped = under ? wrap(under, inner * 1.45, FONT.category, 3) : []
  const underRows = wrapped.length > 2 && direct ? [] : wrapped
  if (trivial) {
    body += lines(cx, cy, underRows, { size: FONT.category, anchor: 'middle', opacity: 0.8 })
  } else {
    const block = heroSize + underRows.length * FONT.category * LINE
    body += label(cx, cy - block / 2 + heroSize / 2, heroText, {
      size: heroSize,
      weight: 700,
      anchor: 'middle',
      fill: lit.length ? 'var(--color-primary-text)' : undefined,
    })
    body += lines(
      cx,
      cy + block / 2 - (underRows.length * FONT.category * LINE) / 2 + 4,
      underRows,
      {
        size: FONT.category,
        anchor: 'middle',
        opacity: 0.75,
      },
    )
  }

  if (direct) {
    const lineH = FONT.category * LINE
    for (const onRight of [true, false]) {
      const ids = slices.map((_, i) => i).filter((i) => placed[i]?.right === onRight)
      if (!ids.length) continue
      const tall = Math.max(
        ...ids.map((i) => (rows[i] as string[]).length + (m.showLabels ? 1 : 0)),
      )
      const gap = tall * lineH + 10
      const ys = spread(
        ids.map((i) => (placed[i] as (typeof placed)[number]).y),
        gap,
        top.height + (tall * lineH) / 2,
        height - (tall * lineH) / 2,
      )
      ids.forEach((i, k) => {
        const s = slices[i] as Slice
        const { mid } = placed[i] as (typeof placed)[number]
        const y = ys[k] as number
        const dir = onRight ? 1 : -1
        const sx = cx + (r + 5) * Math.sin(mid)
        const sy = cy - (r + 5) * Math.cos(mid)
        // The elbow sits just outside the ring at the height of the label.
        const dy = Math.min(1, Math.abs(y - cy) / (r + 14))
        const edge = cx + dir * ((r + 14) * Math.sqrt(1 - dy * dy) + 14)
        const ex = dir * Math.max(dir * edge, dir * (sx + dir * 8))
        body += `<path d="M${n(sx)} ${n(sy)}L${n(ex)} ${n(y)}h${n(dir * 10)}" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/>`
        const own = rows[i] as string[]
        const anchor = onRight ? 'start' : 'end'
        const tx = ex + dir * 18
        const firstY = y - ((own.length + (m.showLabels ? 1 : 0) - 1) * lineH) / 2
        own.forEach((row, ri) => {
          body += label(tx, firstY + ri * lineH, row, {
            size: FONT.category,
            anchor,
            weight: s.lit ? 600 : undefined,
            opacity: s.lit || !m.hasHighlight ? 0.85 : 0.75,
          })
        })
        if (m.showLabels) {
          body += label(tx, firstY + own.length * lineH, caption(s), {
            size: FONT.value,
            anchor,
            weight: 700,
            opacity: s.lit || !m.hasHighlight ? undefined : 0.75,
          })
        }
      })
    }
  }
  if (side) {
    const start = cy - ((items.length - 1) * 38) / 2
    body += side.draw(
      cx + r + 48,
      items.map((_, i) => start + i * 38),
      top.height,
      height,
    )
  }
  return { height, body }
}
