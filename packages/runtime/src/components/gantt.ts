import { GanttBlock, type GanttRow, ganttPosition } from '@starside-io/verso-schema'
import { defineComponent } from '../define.js'
import { html } from '../html.js'
import { inline, inlineToPlainText } from '../inline.js'
import { brokenBlock } from './broken.js'
import { textWidth } from './chart/text.js'

// Milestone labels are placed for a track of this width, at this type size. A
// wider track only leaves them more room.
const TRACK = 1000
const TYPE = 22
/** From the middle of a diamond to its label, and the least space around one. */
const REACH = 18
const GAP = 14

type Side = 'right' | 'left' | 'below'
/** How a label under its diamond hangs: centred, or held inside the track. */
type Hang = 'start' | 'middle' | 'end'

interface PlacedMilestone {
  at: number
  label: string
  side: Side
  hang: Hang
  /** Line under the bar, from 0, for labels that hang below. */
  lane: number
}

type Span = readonly [from: number, to: number]
const touches = (a: Span, b: Span): boolean => a[0] < b[1] + GAP && b[0] < a[1] + GAP

const hangOf = (x: number, w: number): Hang =>
  x - w / 2 < 0 ? 'start' : x + w / 2 > TRACK ? 'end' : 'middle'

const hanging = (x: number, w: number): Span => {
  const hang = hangOf(x, w)
  return hang === 'start' ? [x, x + w] : hang === 'end' ? [x - w, x] : [x - w / 2, x + w / 2]
}

/**
 * Where the label of every milestone goes: beside its diamond where it touches
 * neither the bar nor another milestone, else on a line of its own underneath.
 * Positions are shares of the track, 0 to 1.
 */
export const placeMilestones = (
  bar: Span | undefined,
  milestones: ReadonlyArray<{ at: number; label: string }>,
): PlacedMilestone[] => {
  const beside: Span[] = bar ? [[bar[0] * TRACK, bar[1] * TRACK]] : []
  const lanes: Span[][] = []
  return milestones.map(({ at, label }, i) => {
    const x = at * TRACK
    const w = textWidth(inlineToPlainText(label), TYPE)
    const others = milestones
      .filter((_, j) => j !== i)
      .map((m): Span => [m.at * TRACK - REACH / 2, m.at * TRACK + REACH / 2])
    const free = (span: Span) =>
      span[0] >= 0 &&
      span[1] <= TRACK &&
      // The bar may end right under the diamond, so only its inside counts.
      ![...beside, ...others].some(([a, b]) => span[0] < b && a < span[1])
    const placed = { at, label, hang: hangOf(x, w), lane: 0 }
    for (const [side, span] of [
      ['right', [x + REACH, x + REACH + w]],
      ['left', [x - REACH - w, x - REACH]],
    ] as const) {
      if (!free(span)) continue
      beside.push(span)
      return { ...placed, side }
    }
    const span = hanging(x, w)
    let lane = lanes.findIndex((l) => !l.some((s) => touches(s, span)))
    if (lane < 0) lane = lanes.push([]) - 1
    lanes[lane]?.push(span)
    return { ...placed, side: 'below' as const, lane }
  })
}

const percent = (share: number): string => `${Math.round(share * 10000) / 100}%`

export const Gantt = defineComponent<GanttBlock>({
  name: 'gantt',
  render: (props) => {
    const parsed = GanttBlock.safeParse(props)
    if (!parsed.success) return brokenBlock('gantt', parsed.error)
    const { columns, workstreams, today, legend } = parsed.data
    const share = (at: string | number, edge: 'start' | 'middle' | 'end') =>
      (ganttPosition(columns, at, edge) ?? 0) / columns.length
    const grouped = workstreams.some((w) => w.label)
    const total = workstreams.reduce((sum, w) => sum + w.rows.length, 0)

    const track = (row: GanttRow) => {
      const bar: Span | undefined =
        row.start !== undefined && row.end !== undefined
          ? [share(row.start, 'start'), share(row.end, 'end')]
          : undefined
      const milestones = placeMilestones(
        bar,
        (row.milestones ?? []).map((m) => ({ at: share(m.at, 'middle'), label: m.label })),
      )
      const lanes = Math.max(0, ...milestones.map((m) => (m.side === 'below' ? m.lane + 1 : 0)))
      return html`<div class="verso-gantt-track" style="--lanes:${lanes}">${
        bar
          ? html`<span class="verso-gantt-bar"${row.tone ? html` data-tone="${row.tone}"` : ''} role="img" aria-label="${row.start} to ${row.end}" style="left:${percent(bar[0])};width:${percent(bar[1] - bar[0])}"></span>`
          : ''
      }${milestones.map(
        (m) =>
          html`<span class="verso-gantt-milestone" data-side="${m.side}" data-hang="${m.hang}" style="--at:${percent(m.at)};--lane:${m.lane}"><span class="verso-gantt-milestone-label">${inline(m.label)}</span></span>`,
      )}</div>`
    }

    let line = 1
    const body = workstreams.map((stream) => {
      const rows = stream.rows.map((row, r) => {
        line++
        return html`<div class="verso-gantt-row${r === 0 ? ' is-first' : ''}" style="grid-row:${line}"><div class="verso-gantt-label">${inline(row.label)}</div>${track(row)}</div>`
      })
      const name = grouped
        ? html`<div class="verso-gantt-stream" style="grid-row:${line - rows.length + 1} / span ${rows.length}">${inline(stream.label)}</div>`
        : ''
      return html`${name}${rows}`
    })

    const at = today ? share(today.at, 'middle') : 0
    const label = today ? (today.label ?? 'Today') : ''
    return html`<div class="verso-gantt" style="--cols:${columns.length};--rows:${total}"${grouped ? html` data-grouped` : ''}${today ? html` data-today` : ''}><div class="verso-gantt-head">${columns.map(
      (c) => html`<span>${inline(c)}</span>`,
    )}</div>${body}${
      today
        ? html`<div class="verso-gantt-today"><span data-hang="${hangOf(at * TRACK, textWidth(inlineToPlainText(label), TYPE, 600))}" style="--at:${percent(at)}"><b>${inline(label)}</b></span></div>`
        : ''
    }${
      legend?.length
        ? html`<div class="verso-gantt-legend">${legend.map(
            (l) =>
              html`<span><i class="verso-gantt-bar"${l.tone ? html` data-tone="${l.tone}"` : ''}></i>${inline(l.label)}</span>`,
          )}</div>`
        : ''
    }</div>`
  },
})
