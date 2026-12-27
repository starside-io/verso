import { ChartBlock } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { applyGrid, chartToGrid, switchKind } from './chartGrid'

const chart = (extra: object = {}): ChartBlock =>
  ChartBlock.parse({
    type: 'chart',
    kind: 'column',
    categories: ['2023', '2024'],
    series: [
      { name: 'Net', values: [1, 2], tone: 'accent' },
      { name: 'Gross, total', values: [3, null] },
    ],
    ...extra,
  })

const scatter = ChartBlock.parse({
  type: 'chart',
  kind: 'scatter',
  points: [
    { x: 1, y: 2, label: 'A' },
    { x: 3, y: 4, size: 5 },
  ],
})

const applied = (block: ChartBlock, text: string): ChartBlock => {
  const result = applyGrid(block, text)
  if ('error' in result) throw new Error(result.error)
  return result.block
}

const problem = (block: ChartBlock, text: string): string => {
  const result = applyGrid(block, text)
  return 'error' in result ? result.error : ''
}

describe('chart grid', () => {
  it('writes and reads the same data', () => {
    expect(chartToGrid(chart())).toBe('2023, 2024\nNet, 1, 2\n"Gross, total", 3, ')
    expect(applied(chart(), chartToGrid(chart()))).toEqual(chart())
    expect(chartToGrid(scatter)).toBe('A, 1, 2\n, 3, 4, 5')
    expect(applied(scatter, chartToGrid(scatter))).toEqual(scatter)
  })

  it('keeps escaped quotes', () => {
    const quoted = chart({ series: [{ name: 'The "big" one', values: [1, 2] }] })
    expect(applied(quoted, chartToGrid(quoted))).toEqual(quoted)
  })

  it('takes a table pasted from a spreadsheet, corner cell included', () => {
    const next = applied(chart(), '\t2023\t2024\t2025\nNet\t1\t2\t3')
    expect(next.categories).toEqual(['2023', '2024', '2025'])
    expect(next.series).toEqual([{ name: 'Net', values: [1, 2, 3], tone: 'accent' }])
  })

  it('explains what is wrong instead of returning a broken chart', () => {
    expect(problem(chart(), '2023, 2024\nNet, 1')).toMatch(/"Net" has 1 values/)
    expect(problem(chart(), '2023, 2024\nNet, 1, x')).toBe('"x" is not a number.')
    expect(problem(chart(), '2023')).toMatch(/at least one series/)
    expect(problem(chart(), '2023, 2023\nNet, 1, 2')).toBe('Categories must be unique.')
    expect(problem(scatter, 'A, 1')).toMatch(/needs a label, an x and a y/)
  })

  it('drops highlights and annotations that lost their category', () => {
    const marked = chart({
      highlight: { category: ['2023', '2024'], series: 'Net' },
      annotations: [{ category: '2024', text: 'Peak' }],
    })
    const next = applied(marked, '2023, 2025\nNet, 1, 2')
    expect(next.highlight).toEqual({ category: '2023', series: 'Net' })
    expect(next.annotations).toBeUndefined()
  })
})

describe('switchKind', () => {
  it('always leaves a valid chart', () => {
    const kinds = [
      'bar',
      'column',
      'stacked-bar',
      'stacked-column',
      'line',
      'area',
      'donut',
      'waterfall',
      'scatter',
    ] as const
    const sources = [
      chart({ sort: 'desc', y_axis: { min: 0, max: 9 }, label_width: '30%' }),
      scatter,
      ChartBlock.parse({
        type: 'chart',
        kind: 'waterfall',
        categories: ['Start', 'Up', 'End'],
        series: [{ values: [5, 2, 'total'] }],
        favorable: 'increase',
        tones: { Up: 'accent' },
      }),
    ]
    for (const source of sources) {
      for (const kind of kinds) {
        const result = ChartBlock.safeParse(switchKind(source, kind))
        expect(result.error?.issues ?? [], `${source.kind} to ${kind}`).toEqual([])
      }
    }
  })
})
