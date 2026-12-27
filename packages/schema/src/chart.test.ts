import { describe, expect, it } from 'vitest'
import { ChartBlock, Slide } from './index.js'

const column = {
  type: 'chart',
  kind: 'column',
  categories: ['2023', '2024'],
  series: [{ name: 'Revenue', values: [12, 18] }],
}

const messages = (block: unknown): string => {
  const parsed = ChartBlock.safeParse(block)
  return parsed.success ? '' : parsed.error.issues.map((i) => i.message).join('\n')
}

describe('ChartBlock', () => {
  it('accepts a minimal chart and coerces numeric categories', () => {
    const parsed = ChartBlock.parse({
      ...column,
      categories: [2023, 2024],
      highlight: { category: 2024 },
    })
    expect(parsed.categories).toEqual(['2023', '2024'])
    expect(parsed.highlight?.category).toBe('2024')
  })

  it.each([
    [
      'length mismatch',
      { series: [{ name: 'Revenue', values: [1] }] },
      /has 1 values but there are 2/,
    ],
    ['no series', { series: [] }, /at least one entry in "series"/],
    ['no categories', { categories: [] }, /at least one entry in "categories"/],
    ['duplicate categories', { categories: ['a', 'a'] }, /categories must be unique/],
    [
      'unknown highlight',
      { highlight: { category: '2030' } },
      /unknown category "2030".*"2023", "2024"/,
    ],
    [
      'reference line on a donut',
      { kind: 'donut', reference_lines: [{ value: 3 }] },
      /do not support "reference_lines"/,
    ],
    ['axis settings on categories', { x_axis: { min: 0 } }, /name it with "x_axis": \{ "label"/],
    ['unknown forecast start', { forecast_from: '2030' }, /unknown category "2030"/],
    ['forecast without actuals', { forecast_from: '2023' }, /nothing is left as actuals.*"2024"/],
    ['sorted forecast', { forecast_from: '2024', sort: 'asc' }, /would mix actuals and forecasts/],
    [
      'forecast on a donut',
      { kind: 'donut', forecast_from: '2024' },
      /do not support "forecast_from"/,
    ],
    ['growth on a bar chart', { kind: 'bar', growth: [{ from: '2023', to: '2024' }] }, /"growth"/],
    ['growth to nowhere', { growth: [{ from: '2023', to: '2030' }] }, /unknown category "2030"/],
    ['growth backwards', { growth: [{ from: '2024', to: '2023' }] }, /has to run forward/],
    [
      'growth of one of several series',
      {
        series: [
          { name: 'a', values: [1, 2] },
          { name: 'b', values: [1, 2] },
        ],
        growth: [{ from: '2023', to: '2024' }],
      },
      /say which series.*"a", "b"/,
    ],
    [
      'growth from zero',
      { series: [{ values: [0, 2] }], growth: [{ from: '2023', to: '2024' }] },
      /write a "label" instead/,
    ],
    ['unknown annotation', { annotations: [{ category: 'x', text: 'y' }] }, /unknown category "x"/],
    ['truncated bars', { y_axis: { min: 10 } }, /must start at zero/],
    ['axis below data', { y_axis: { max: 15 } }, /below the largest value/],
    ['points on a column chart', { points: [{ x: 1, y: 1 }] }, /only applies to scatter/],
    ['total outside a waterfall', { series: [{ name: 'a', values: [1, 'total'] }] }, /waterfall/],
    ['text value', { series: [{ name: 'a', values: [1, '2'] }] }, /must be numbers, null/],
    ['only nulls', { series: [{ name: 'a', values: [null, null] }] }, /no numeric values/],
    ['sorted time series', { kind: 'line', sort: 'desc' }, /"sort" is not supported by line/],
    ['negative donut', { kind: 'donut', series: [{ name: 'a', values: [3, -1] }] }, /negative/],
    ['empty scatter', { kind: 'scatter' }, /scatter charts need "points"/],
    ['unnamed series', { series: [{ values: [1, 2] }, { values: [1, 2] }] }, /needs a "name"/],
  ])('rejects %s', (_, patch, expected) => {
    expect(messages({ ...column, ...patch })).toMatch(expected)
  })

  it('checks that waterfall totals add up, with room for rounding', () => {
    const bridge = (end: number) => ({
      type: 'chart',
      kind: 'waterfall',
      categories: ['Start', 'Up', 'Down', 'End'],
      series: [{ name: 'EBITDA', values: [100, 30, -10, end] }],
      totals: [0, 3],
    })
    expect(messages(bridge(120))).toBe('')
    expect(messages(bridge(121))).toBe('')
    expect(messages(bridge(140))).toMatch(/"End" is 140 but the steps before it add up to 120/)
  })
})

describe('waterfall colors and label width', () => {
  const bridge = {
    type: 'chart',
    kind: 'waterfall',
    categories: ['Start', 'Down', 'End'],
    series: [{ values: [10, -2, 'total'] }],
    totals: [0],
  }

  it('takes a favorable direction and a tone per bar', () => {
    expect(messages({ ...bridge, favorable: 'decrease', tones: { Down: 'accent' } })).toBe('')
    expect(messages({ ...bridge, tones: { Up: 'accent' } })).toMatch(/unknown category "Up"/)
    expect(messages({ ...bridge, tones: { Down: 'red' } })).not.toBe('')
  })

  it('hides the category names only where they stand under the plot', () => {
    expect(messages({ ...column, x_axis: { show: false } })).toBe('')
    expect(messages({ ...column, kind: 'bar', x_axis: { show: false } })).toMatch(/does not apply/)
  })

  it('keeps each option to the kinds that draw it', () => {
    expect(messages({ ...column, favorable: 'increase' })).toMatch(/only applies to waterfall/)
    expect(messages({ ...column, tones: { '2023': 'accent' } })).toMatch(
      /only applies to waterfall/,
    )
    expect(messages({ ...column, label_width: '30%' })).toBe('')
    expect(messages({ ...bridge, label_width: '30%' })).toMatch(/do not support "label_width"/)
  })
})

describe('chart inside a slide', () => {
  it('surfaces chart errors instead of accepting an unknown custom block', () => {
    const parsed = Slide.safeParse({ id: 's', content: [{ ...column, series: [] }] })
    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues[0]?.path).toEqual(['content', 0, 'series'])
  })

  it('reports charts nested in containers', () => {
    const slide = { id: 's', content: [{ type: 'card', content: [{ ...column, kind: 'pie' }] }] }
    const parsed = Slide.safeParse(slide)
    expect(parsed.error?.issues.map((i) => i.path)).toEqual([['content', 0, 'content', 0, 'kind']])
  })

  it('parses valid charts to the typed block', () => {
    const parsed = Slide.parse({ id: 's', content: [column] })
    expect(parsed.content[0]).toMatchObject({ type: 'chart', kind: 'column' })
  })
})
