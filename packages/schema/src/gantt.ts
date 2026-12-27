import { z } from 'zod'
import { BaseBlock } from './base.js'
import { Tone } from './style.js'

// A place on the time scale: the label of a column, or a number of columns from
// the left edge (1.5 is the middle of the second column). A label means the
// start of its column for `start`, the end of it for `end`, and the middle for
// milestones and the today marker.
export const GanttPosition = z.union([z.string(), z.number().min(0)])
export type GanttPosition = z.infer<typeof GanttPosition>

export const GanttMilestone = z.object({ at: GanttPosition, label: z.string() }).strict()
export type GanttMilestone = z.infer<typeof GanttMilestone>

// A row holds one bar (`start` and `end`), milestones, or both.
export const GanttRow = z
  .object({
    label: z.string(),
    start: GanttPosition.optional(),
    end: GanttPosition.optional(),
    tone: Tone.optional(),
    milestones: z.array(GanttMilestone).optional(),
  })
  .strict()
export type GanttRow = z.infer<typeof GanttRow>

export const GanttWorkstream = z
  .object({ label: z.string().optional(), rows: z.array(GanttRow).min(1) })
  .strict()
export type GanttWorkstream = z.infer<typeof GanttWorkstream>

const GanttBlockShape = BaseBlock.extend({
  type: z.literal('gantt'),
  // The time scale: weeks, months or quarters, all of the same length.
  columns: z.array(z.string()).min(2).max(24),
  workstreams: z.array(GanttWorkstream).min(1),
  today: z.object({ at: GanttPosition, label: z.string().optional() }).strict().optional(),
  // What the bar tones stand for, printed under the plan.
  legend: z.array(z.object({ tone: Tone.optional(), label: z.string() }).strict()).optional(),
})

const EDGE = { start: 0, middle: 0.5, end: 1 } as const

/** A position as a number of columns from the left edge. Undefined for an unknown label. */
export const ganttPosition = (
  columns: readonly string[],
  at: GanttPosition,
  edge: keyof typeof EDGE,
): number | undefined => {
  if (typeof at === 'number') return at
  const index = columns.indexOf(at)
  return index < 0 ? undefined : index + EDGE[edge]
}

const checkGantt = (g: z.infer<typeof GanttBlockShape>, ctx: z.RefinementCtx): void => {
  const fail = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path, message })
  const place = (at: GanttPosition, edge: keyof typeof EDGE, path: (string | number)[]) => {
    const position = ganttPosition(g.columns, at, edge)
    if (position === undefined) {
      const names = g.columns.map((c) => `"${c}"`).join(', ')
      fail(path, `"${at}" is not a column, use one of ${names} or a number of columns`)
    } else if (position > g.columns.length) {
      fail(path, `${at} is past the last column, the scale ends at ${g.columns.length}`)
    }
    return position
  }

  g.columns.forEach((c, i) => {
    if (g.columns.indexOf(c) !== i) fail(['columns', i], `column "${c}" is there twice`)
  })
  if (g.today) place(g.today.at, 'middle', ['today', 'at'])
  g.workstreams.forEach((stream, s) =>
    stream.rows.forEach((row, r) => {
      const path = ['workstreams', s, 'rows', r]
      row.milestones?.forEach((m, i) => place(m.at, 'middle', [...path, 'milestones', i, 'at']))
      if (row.start === undefined && row.end === undefined) {
        if (!row.milestones?.length) {
          fail(path, `row "${row.label}" needs "start" and "end", or "milestones"`)
        }
        return
      }
      if (row.start === undefined || row.end === undefined) {
        fail(path, `row "${row.label}" needs both "start" and "end"`)
        return
      }
      const from = place(row.start, 'start', [...path, 'start'])
      const to = place(row.end, 'end', [...path, 'end'])
      if (from !== undefined && to !== undefined && from >= to) {
        fail([...path, 'end'], `row "${row.label}" ends before it starts`)
      }
    }),
  )
}

// Roadmap: activities in workstreams as bars across a time scale.
export const GanttBlock = GanttBlockShape.superRefine(checkGantt)
export type GanttBlock = z.infer<typeof GanttBlock>
