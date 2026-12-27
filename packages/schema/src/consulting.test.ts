import { describe, expect, it } from 'vitest'
import {
  DriverTreeBlock,
  GanttBlock,
  MatrixBlock,
  Slide,
  TableBlock,
  ganttPosition,
  invalidHarveyBalls,
  treeLevels,
  type z,
} from './index.js'

const messages = (schema: z.ZodTypeAny, value: unknown): string => {
  const parsed = schema.safeParse(value)
  return parsed.success ? '' : parsed.error.issues.map((i) => i.message).join('\n')
}

describe('Harvey balls in table cells', () => {
  const table = (cell: string) => ({ type: 'table', columns: ['a'], rows: [[cell]] })

  it.each([':harvey-0:', ':harvey-100: in full', 'Ratio 3:harvest:', '\\:harvey-60:'])(
    'accepts %j',
    (cell) => expect(messages(TableBlock, table(cell))).toBe(''),
  )

  it.each([':harvey-60:', ':harvey:', ':Harvey-50:', ':harvey-075:'])('rejects %j', (cell) => {
    expect(messages(TableBlock, table(cell))).toMatch(/not a Harvey ball, use one of :harvey-0:/)
    expect(invalidHarveyBalls(cell)).toEqual([cell])
  })
})

describe('MatrixBlock', () => {
  const matrix = {
    type: 'matrix',
    x_axis: { label: 'Ease' },
    y_axis: { label: 'Value', low: 'Little', high: 'Much' },
    items: [{ label: 'A', x: 0, y: 1, highlight: true }],
  }

  it('accepts a matrix and keeps every field through the slide', () => {
    const slide = Slide.parse({ id: 's', content: [matrix] })
    expect(slide.content[0]).toEqual(matrix)
  })

  it.each([
    ['position off the plot', { items: [{ label: 'A', x: 1.2, y: 0 }] }],
    ['no items', { items: [] }],
    ['unknown quadrant', { quadrants: { middle: 'x' } }],
    ['missing axis', { x_axis: undefined }],
  ])('rejects %s', (_, patch) => {
    expect(MatrixBlock.safeParse({ ...matrix, ...patch }).success).toBe(false)
  })
})

describe('GanttBlock', () => {
  const gantt = (row: object, rest: object = {}) => ({
    type: 'gantt',
    columns: ['Q1', 'Q2', 'Q3'],
    workstreams: [{ label: 'Build', rows: [{ label: 'Line', ...row }] }],
    ...rest,
  })

  it('reads labels as the start, middle or end of their column', () => {
    const columns = ['Q1', 'Q2']
    expect(ganttPosition(columns, 'Q2', 'start')).toBe(1)
    expect(ganttPosition(columns, 'Q2', 'middle')).toBe(1.5)
    expect(ganttPosition(columns, 'Q2', 'end')).toBe(2)
    expect(ganttPosition(columns, 0.25, 'end')).toBe(0.25)
    expect(ganttPosition(columns, 'Q9', 'start')).toBeUndefined()
  })

  it.each([
    [{ start: 'Q1', end: 'Q1' }],
    [{ start: 0.5, end: 'Q3', tone: 'primary' }],
    [{ milestones: [{ at: 'Q2', label: 'Gate' }] }],
  ])('accepts %j', (row) => expect(messages(GanttBlock, gantt(row))).toBe(''))

  it.each([
    [{ start: 'Q4', end: 'Q3' }, {}, /"Q4" is not a column, use one of "Q1", "Q2", "Q3"/],
    [{ start: 0, end: 3.5 }, {}, /past the last column/],
    [{ start: 'Q3', end: 'Q1' }, {}, /ends before it starts/],
    [{ start: 'Q1' }, {}, /needs both "start" and "end"/],
    [{}, {}, /or "milestones"/],
    [{ start: 'Q1', end: 'Q1' }, { today: { at: 'May' } }, /"May" is not a column/],
    [{ start: 'Q1', end: 'Q1' }, { columns: ['Q1', 'Q1'] }, /there twice/],
  ])('rejects %j %j', (row, rest, message) => {
    expect(messages(GanttBlock, gantt(row, rest))).toMatch(message)
  })

  it('reports problems with their path through the slide, nested in a card too', () => {
    const parsed = Slide.safeParse({
      id: 's',
      content: [{ type: 'card', content: [gantt({ start: 'Q9', end: 'Q3' })] }],
    })
    expect(parsed.error?.issues[0]?.path.join('.')).toBe(
      'content.0.content.0.workstreams.0.rows.0.start',
    )
  })
})

describe('DriverTreeBlock', () => {
  const nest = (levels: number): object =>
    levels > 1 ? { label: 'n', children: [nest(levels - 1)] } : { label: 'n' }

  it('takes up to four levels', () => {
    expect(messages(DriverTreeBlock, { type: 'driver-tree', root: nest(4) })).toBe('')
    expect(messages(DriverTreeBlock, { type: 'driver-tree', root: nest(5) })).toMatch(
      /has 5 levels, but at most 4/,
    )
    expect(treeLevels({ label: 'a', children: [{ label: 'b' }] })).toBe(2)
  })

  it('rejects unknown operators and misspelled fields', () => {
    for (const root of [
      { label: 'a', operator: 'x' },
      { label: 'a', childs: [] },
    ]) {
      expect(DriverTreeBlock.safeParse({ type: 'driver-tree', root }).success).toBe(false)
    }
  })
})
