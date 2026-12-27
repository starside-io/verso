import { CHART_KINDS, ChartBlock } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import {
  EXTRA_KINDS,
  applyRows,
  forecastOptions,
  newGrowthRow,
  newLineRow,
  setForecast,
  toRows,
} from './chartExtras'
import { applyGrid, switchKind } from './chartGrid'

const chart = (raw: object = {}): ChartBlock =>
  ChartBlock.parse({
    type: 'chart',
    kind: 'column',
    categories: ['2023', '2024', '2025'],
    series: [{ name: 'Revenue', values: [10, 20, 30] }],
    ...raw,
  })
const two = [
  { name: 'Revenue', values: [10, 20, 30] },
  { name: 'Cost', values: [8, 9, 10] },
]
const line = { value: '25', label: '', tone: '' }

describe('chart extras', () => {
  it('offers each extra for exactly the kinds the schema allows', () => {
    const sample = {
      reference_lines: [{ value: 1 }],
      forecast_from: '2024',
      growth: [{ from: '2023', to: '2025' }],
    }
    for (const kind of CHART_KINDS.filter((k) => k !== 'scatter')) {
      for (const key of Object.keys(sample) as (keyof typeof sample)[]) {
        const ok = ChartBlock.safeParse({ ...chart(), kind, [key]: sample[key] }).success
        expect([kind, key, (EXTRA_KINDS[key] as string[]).includes(kind)]).toEqual([kind, key, ok])
      }
    }
  })

  it('writes only the fields that are filled in, and reads them back', () => {
    const rows = [line, { value: '-1.5', label: 'Floor', tone: 'muted' }]
    const applied = applyRows(chart(), 'reference_lines', rows)
    expect(applied).toEqual({
      block: chart({
        reference_lines: [{ value: 25 }, { value: -1.5, label: 'Floor', tone: 'muted' }],
      }),
    })
    expect(toRows((applied as { block: ChartBlock }).block, 'reference_lines')).toEqual(rows)
  })

  it('removes the key with the last row', () => {
    const applied = applyRows(chart({ reference_lines: [{ value: 1 }] }), 'reference_lines', [])
    expect(applied).toEqual({ block: chart() })
  })

  it('says which row is wrong', () => {
    expect(applyRows(chart(), 'reference_lines', [line, { ...line, value: '' }])).toEqual({
      problems: [{ row: 1, message: 'Enter a number.' }],
    })
    const back = { from: '2025', to: '2023', label: '', series: '' }
    expect(applyRows(chart(), 'growth', [{ ...back, from: '2023', to: '2024' }, back])).toEqual({
      problems: [{ row: 1, message: expect.stringMatching(/run forward.*\.$/) }],
    })
  })

  it('starts new rows with values the schema accepts', () => {
    for (const kind of EXTRA_KINDS.growth) {
      for (const block of [chart({ kind }), chart({ kind, series: two })]) {
        expect(applyRows(block, 'growth', [newGrowthRow(block)])).toHaveProperty('block')
        expect(applyRows(block, 'reference_lines', [newLineRow(block)])).toHaveProperty('block')
      }
    }
    expect(newLineRow(chart()).value).toBe('20')
    expect(newGrowthRow(chart({ series: two })).series).toBe('Revenue')
  })

  it('sets a forecast after the first category and gives up sorting', () => {
    expect(forecastOptions(chart())).toEqual(['2024', '2025'])
    const next = setForecast(chart({ sort: 'desc' }), '2025')
    expect(ChartBlock.safeParse(next).success).toBe(true)
    expect(next).toEqual(chart({ forecast_from: '2025' }))
    expect(setForecast(next, '')).toEqual(chart())
  })
})

describe('extras when the chart changes', () => {
  const full = chart({
    reference_lines: [{ value: 25 }],
    forecast_from: '2025',
    growth: [{ from: '2023', to: '2025' }],
    x_axis: { label: 'Year' },
  })

  it('keeps what the new kind can show and drops the rest', () => {
    expect(switchKind(full, 'line')).toEqual({ ...full, kind: 'line' })
    const bar = switchKind(full, 'bar')
    expect(bar.growth).toBeUndefined()
    expect(bar.reference_lines).toEqual([{ value: 25 }])
    const donut = switchKind(full, 'donut')
    expect(ChartBlock.safeParse(donut).success).toBe(true)
    expect(Object.keys(donut).sort()).toEqual(['categories', 'kind', 'series', 'type'])
  })

  it('follows a category or series that is renamed', () => {
    const named = chart({
      series: two,
      forecast_from: '2025',
      growth: [{ from: '2023', to: '2025', series: 'Cost' }],
      highlight: { category: '2025', series: 'Cost' },
    })
    const next = applyGrid(named, '2023, 2024, 2025F\nRevenue, 10, 20, 30\nCosts, 8, 9, 10')
    expect(next).toMatchObject({
      block: {
        forecast_from: '2025F',
        growth: [{ from: '2023', to: '2025F', series: 'Costs' }],
        highlight: { category: '2025F', series: 'Costs' },
      },
    })
  })

  it('drops brackets and a forecast whose category is gone', () => {
    const next = applyGrid(full, '2023, 2024\nRevenue, 10, 20')
    expect(next).toEqual({
      block: chart({
        categories: ['2023', '2024'],
        series: [{ name: 'Revenue', values: [10, 20] }],
        reference_lines: [{ value: 25 }],
        x_axis: { label: 'Year' },
      }),
    })
  })

  it('names the series of a bracket once there are several', () => {
    const next = applyGrid(full, '2023, 2024, 2025\nRevenue, 10, 20, 30\nCost, 8, 9, 10')
    expect(next).toMatchObject({
      block: { growth: [{ from: '2023', to: '2025', series: 'Revenue' }] },
    })
  })
})
