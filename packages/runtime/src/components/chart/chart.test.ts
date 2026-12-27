import type { ChartBlock, ChartKind } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { renderToString } from '../../html.js'
import type { RenderContext } from '../../types.js'
import { foldSlices } from './donut.js'
import { FLATTEST } from './drawings.js'
import { makeFormat, parseUnit } from './format.js'
import { fitStart, forecastName, growthText, referenceText } from './frame.js'
import { CHART_DRAWINGS, CHART_WIDTHS, Chart, keepShownDrawings } from './index.js'
import { type Box, declutter, overlaps, spread } from './labels.js'
import { makeModel } from './model.js'
import { makePalette } from './paint.js'
import { band, linear, niceStep, niceTicks, snugTicks } from './scale.js'
import { textWidth, truncate, withFont, wrap } from './text.js'
import { waterfallSteps } from './waterfall.js'

describe('scales', () => {
  it('maps linearly and survives an empty domain', () => {
    expect(linear([0, 10], [100, 0])(2.5)).toBe(75)
    expect(linear([5, 5], [0, 100])(5)).toBe(0)
  })

  it('centres marks in their band and respects the maximum size', () => {
    const b = band(4, 0, 400, 0.5, 30)
    expect([b.step, b.size, b.center(0), b.center(3)]).toEqual([100, 30, 50, 350])
  })

  it('picks round steps', () => {
    expect([0.7, 1.4, 2.3, 4, 7, 23].map(niceStep)).toEqual([1, 2, 2.5, 5, 10, 25])
  })

  it('covers the data with round ticks and no float noise', () => {
    expect(niceTicks(0, 121)).toEqual([0, 50, 100, 150])
    expect(niceTicks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1])
    expect(niceTicks(-12, 30)).toEqual([-20, 0, 20, 40])
    expect(snugTicks(0, 104)).toEqual([0, 25, 50, 75, 100, 125])
    const signed = snugTicks(-3.2, 4.5)
    expect(signed[0]).toBeLessThanOrEqual(-3.2)
    expect(signed.at(-1)).toBeGreaterThanOrEqual(4.5)
    expect(niceTicks(7, 7).length).toBeGreaterThan(1)
  })
})

describe('number formatting', () => {
  const one = (unit: ChartBlock['unit'], v: number, all = [v]) => makeFormat(unit, all)(v)

  it('splits shorthand units', () => {
    expect(parseUnit('$M')).toMatchObject({ prefix: '$', suffix: 'M' })
    expect(parseUnit('%')).toMatchObject({ prefix: '', suffix: '%' })
    expect(parseUnit('users')).toMatchObject({ prefix: '', suffix: ' users' })
    expect(parseUnit({ suffix: 'x' })).toMatchObject({ prefix: '', suffix: 'x' })
  })

  it('drops the magnitude of a zero, but not its unit', () => {
    expect(one('$M', 0, [0, 5])).toBe('$0')
    expect(one('$', 0)).toBe('$0')
    expect(one('%', 0)).toBe('0%')
    expect(one('users', 0)).toBe('0 users')
  })

  it('groups thousands and compacts large numbers', () => {
    expect(one(undefined, 4200)).toBe('4,200')
    expect(one(undefined, 12_400)).toBe('12.4K')
    expect(one('$', 3_400_000)).toBe('$3.4M')
    expect(one(undefined, 999_960)).toBe('1M')
    expect(one(undefined, 125_000)).toBe('125K')
  })

  it('does not stack a compact letter on a unit that has a magnitude', () => {
    expect(one('$M', 12_400)).toBe('$12,400M')
  })

  it('shares precision across the chart and prints zero plainly', () => {
    const f = makeFormat('%', [12.5, 8, 0])
    expect([f(12.5), f(8), f(0)]).toEqual(['12.5%', '8.0%', '0%'])
    expect(one({ suffix: '%', decimals: 2 }, 99.95)).toBe('99.95%')
  })

  it('gives compact numbers with the same letter the same decimals', () => {
    const cases = makeFormat(undefined, [36_000, 35_400, 33_000])
    expect([cases(36_000), cases(35_400), cases(33_000)]).toEqual(['36.0K', '35.4K', '33.0K'])
    const whole = makeFormat(undefined, [390_000, 324_400, 60_000])
    expect([whole(390_000), whole(324_400), whole(60_000)]).toEqual(['390K', '324K', '60K'])
    const mixed = makeFormat('$', [950_000, 1_200_000, 2_000_000])
    expect([mixed(950_000), mixed(1_200_000), mixed(2_000_000)]).toEqual([
      '$950K',
      '$1.2M',
      '$2.0M',
    ])
  })

  it('prints cents in full', () => {
    expect(one('$', 2.5)).toBe('$2.50')
    expect(one('$M', 2.5)).toBe('$2.5M')
  })

  it('puts the sign before the currency', () => {
    expect(one('$M', -7)).toBe('\u2212$7M')
    expect(makeFormat('$M', [7])(7, { signed: true })).toBe('+$7M')
  })
})

describe('text', () => {
  it('wraps to the line limit and ends overflow with an ellipsis', () => {
    const rows = wrap('Human resources and general administration', 130, 20, 2)
    expect(rows).toHaveLength(2)
    expect(rows[1]).toMatch(/…$/)
    for (const row of rows) expect(textWidth(row, 20)).toBeLessThanOrEqual(130)
  })

  it('measures Inter within four percent of the browser', () => {
    // getComputedTextLength() at 22px, divided by the font size.
    const measured: [string, number, number][] = [
      ['Subscriptions', 6.216, 6.634],
      ['$121M', 2.874, 3.009],
      ['1,000 TWh', 4.924, 5.172],
      ['Break-even 9.0M', 7.805, 8.136],
    ]
    for (const [text, regular, bold] of measured) {
      expect(Math.abs(textWidth(text, 1) / regular - 1)).toBeLessThan(0.04)
      expect(Math.abs(textWidth(text, 1, 700) / bold - 1)).toBeLessThan(0.04)
    }
    expect(textWidth('\u00e9t\u00e9', 20)).toBe(textWidth('ete', 20))
  })

  it('falls back to a wider estimate for other fonts, and only while drawing', () => {
    const inter = textWidth('Subscriptions', 20)
    expect(withFont('Inter, sans-serif', () => textWidth('Subscriptions', 20))).toBe(inter)
    expect(withFont('Georgia', () => textWidth('Subscriptions', 20))).not.toBe(inter)
    expect(textWidth('Subscriptions', 20)).toBe(inter)
  })

  it('balances wrapped lines without adding any', () => {
    // Filled up, the last line would hold "slow" alone.
    expect(wrap('App and service too slow', 210, 20)).toEqual(['App and', 'service too slow'])
    expect(wrap('No advice on a first home', 210, 20)).toEqual(['No advice on', 'a first home'])
  })

  it('leaves short text alone', () => {
    expect(truncate('Sales', 200, 20)).toBe('Sales')
  })
})

describe('label collisions', () => {
  const box = (x: number, y = 0): Box => ({ x, y, w: 40, h: 20 })

  it('keeps the higher priority label of a colliding pair', () => {
    const items = [
      { box: box(0), priority: 0, id: 'a' },
      { box: box(30), priority: 5, id: 'b' },
      { box: box(100), priority: 0, id: 'c' },
    ]
    expect(declutter(items).map((i) => i.id)).toEqual(['b', 'c'])
    expect(declutter(items, [box(100)]).map((i) => i.id)).toEqual(['b'])
  })

  it('detects overlap with a gap', () => {
    expect(overlaps(box(0), box(41))).toBe(false)
    expect(overlaps(box(0), box(41), 4)).toBe(true)
  })

  it('spreads positions apart, in order and in range', () => {
    const out = spread([50, 52, 51, 200], 20, 0, 210)
    expect(out[1]).toBeGreaterThan(out[2] as number)
    const sorted = [...out].sort((a, b) => a - b)
    for (let i = 1; i < sorted.length; i++) {
      expect((sorted[i] as number) - (sorted[i - 1] as number)).toBeGreaterThanOrEqual(20 - 1e-6)
    }
    expect(sorted[0]).toBeGreaterThanOrEqual(0)
    expect(spread([99, 100], 20, 0, 100)).toEqual([80, 100])
    expect(spread([10, 90], 20, 0, 100)).toEqual([10, 90])
  })

  it('reserves headroom above every mark', () => {
    const top = fitStart(500, 0, [
      { share: 1, room: 30 },
      { share: 0.9, room: 120 },
    ])
    const markTop = (share: number) => 500 - (500 - top) * share
    expect(markTop(1)).toBeGreaterThanOrEqual(30)
    expect(markTop(0.9)).toBeGreaterThanOrEqual(120 - 1e-6)
  })
})

describe('kind helpers', () => {
  it('accumulates waterfall steps', () => {
    expect(waterfallSteps([10, 5, -3, 'total'], [0])).toEqual([
      { from: 0, to: 10, total: true },
      { from: 10, to: 15, total: false },
      { from: 15, to: 12, total: false },
      { from: 0, to: 12, total: true },
    ])
  })

  it('folds small donut slices into Other but never a highlighted one', () => {
    const slices = [30, 25, 20, 10, 6, 5, 3, 1].map((value, i) => ({
      name: `s${i}`,
      value,
      lit: i === 7,
    }))
    const out = foldSlices(slices)
    expect(out).toHaveLength(6)
    expect(out.map((s) => s.name)).toContain('s7')
    expect(out.at(-1)).toMatchObject({ name: 'Other', value: 14 })
  })

  it('picks readable ink on light and dark themes', () => {
    const light = makePalette({ primary: '#1A3C6E', secondary: '#4A90D9', classic: '#F4F4F4' })
    expect(light.tone('primary').ink).toContain('--color-background')
    expect(light.neutral().ink).toContain('--color-foreground')
    const dark = makePalette({
      primary: '#FF2E88',
      secondary: '#00E5FF',
      classic: '#0B0E1F',
      background: '#0B0E1F',
      foreground: '#E8F4FF',
    })
    expect(dark.tone('secondary').ink).toContain('--color-background')
    expect(dark.neutral().ink).toContain('--color-foreground')
  })
})

// Minimal well-formedness check: balanced tags, quoted attributes, and no bare
// ampersands or angle brackets in text.
const assertWellFormed = (xml: string) => {
  const stack: string[] = []
  const token = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g
  let last = 0
  for (const m of xml.matchAll(token)) {
    expect(xml.slice(last, m.index)).not.toMatch(/[<>]|&(?!(amp|lt|gt|quot|#39);)/)
    last = (m.index ?? 0) + m[0].length
    if (m[1]) expect(stack.pop()).toBe(m[2])
    else if (!m[4]) stack.push(m[2] as string)
  }
  expect(xml.slice(last)).toBe('')
  expect(stack).toEqual([])
}

const ctx = {
  colors: { primary: '#1A3C6E', secondary: '#4A90D9', classic: '#F4F4F4' },
} as unknown as RenderContext
const render = (block: unknown): string => renderToString(Chart.render(block as ChartBlock, ctx))
const svgs = (out: string): string[] => out.match(/<svg[\s\S]*?<\/svg>/g) ?? []

const EVIL = '<script>"&\''
const table = {
  type: 'chart',
  categories: ['A', EVIL, 'C'],
  unit: EVIL,
  title: EVIL,
  source: EVIL,
}
const two = [
  { name: EVIL, values: [4, 9, 2] },
  { name: 'Other', values: [3, 5, 6] },
]
const note = [{ category: EVIL, text: EVIL }]
const CASES: Record<ChartKind, object> = {
  bar: { ...table, series: two, annotations: note },
  column: { ...table, series: two, annotations: note },
  'stacked-bar': { ...table, series: two, annotations: note },
  'stacked-column': { ...table, series: two, annotations: note },
  line: { ...table, series: two, annotations: note },
  area: { ...table, series: two, annotations: note },
  donut: { ...table, series: two.slice(0, 1), highlight: { category: EVIL } },
  waterfall: { ...table, series: [{ name: EVIL, values: [4, 9, 'total'] }], annotations: note },
  scatter: {
    type: 'chart',
    title: EVIL,
    points: [
      { x: 1, y: 2, label: EVIL, size: 3 },
      { x: 4, y: 1, label: 'B' },
    ],
    x_axis: { label: EVIL, unit: EVIL },
    y_axis: { label: EVIL },
    annotations: note,
  },
}

describe('Charts among other blocks', () => {
  const categories = ['Ashmere', 'Corvane', 'Dunmarsh', 'Farrowby']
  const utilisation: ChartBlock = {
    type: 'chart',
    kind: 'bar',
    categories,
    series: [{ name: 'Utilisation', values: [74, 72, 54, 48] }],
    unit: '%',
    reference_lines: [{ value: 61, label: 'Group' }],
  }
  const waiting: ChartBlock = {
    type: 'chart',
    kind: 'bar',
    categories,
    series: [{ name: 'Waiting', values: [2300, 1800, 400, 250] }],
  }
  const draw = (block: ChartBlock, chart?: RenderContext['chart']) =>
    svgs(renderToString(Chart.render(block, { ...ctx, chart })))
  const rowsOf = (svg: string) =>
    categories.map((c) => Number(new RegExp(`y="([\\d.]+)"[^>]*>${c}<`).exec(svg)?.[1]))

  it('puts the same rows of two bar charts at the same height', () => {
    const alone = draw(waiting)
    const left = draw(utilisation, { peers: [waiting], namedBelow: false })
    const right = draw(waiting, { peers: [utilisation], namedBelow: false })
    left.forEach((svg, i) => {
      expect(rowsOf(right[i] as string)).toEqual(rowsOf(svg))
      expect(rowsOf(alone[i] as string)).not.toEqual(rowsOf(svg))
    })
  })

  it('leaves a chart with other rows alone', () => {
    const other = { ...utilisation, categories: [...categories].reverse() }
    expect(draw(waiting, { peers: [other], namedBelow: false })).toEqual(draw(waiting))
  })

  it('leaves out the category names a table below repeats, unless asked for', () => {
    const column = { ...waiting, kind: 'column' as const }
    const named = { peers: [], namedBelow: true }
    expect(draw(column, named).join()).not.toContain('>Ashmere<')
    expect(draw({ ...column, x_axis: { show: true } }, named).join()).toContain('Ashmere')
    expect(draw({ ...column, x_axis: { show: false } }).join()).not.toContain('>Ashmere<')
  })

  it('sets a highlighted forecast apart from the others', () => {
    const out = render({
      ...waiting,
      kind: 'column',
      forecast_from: 'Corvane',
      highlight: { category: 'Farrowby' },
    })
    expect(out).toContain('color-mix(in oklab, var(--color-primary) 76%, var(--color-background))')
    expect(out).toContain(' 34%, var(--color-background))')
  })

  it('has a drawing that spans the widest column at the least height', () => {
    CHART_WIDTHS.forEach(({ width, heights }, i) => {
      const widest = CHART_WIDTHS[i + 1]?.from ?? 1728
      expect((heights[0] * widest) / width).toBeLessThanOrEqual(FLATTEST)
    })
  })
})

describe('Chart component', () => {
  it('draws reference lines, inside the scale even when no mark gets there', () => {
    for (const kind of ['bar', 'column', 'stacked-bar', 'stacked-column', 'line', 'area']) {
      const out = render({
        type: 'chart',
        kind,
        categories: ['A', 'B'],
        series: [{ values: [3, 5] }],
        reference_lines: [{ value: 9, label: 'Break-even' }],
      })
      for (const svg of svgs(out)) {
        expect(svg).toContain('stroke-dasharray')
        // In a flat drawing the name wraps next to its line.
        expect(svg).toMatch(/>Break-even( 9)?</)
        assertWellFormed(svg)
      }
    }
  })

  describe('waterfall colors', () => {
    // Bars in order: total 10, rise, fall, total.
    const fills = (extra: object = {}): string[] => {
      const out = render({
        type: 'chart',
        kind: 'waterfall',
        categories: ['Start', 'Up', 'Down', 'End'],
        series: [{ values: [10, 5, -2, 'total'] }],
        totals: [0],
        ...extra,
      })
      return [...(svgs(out)[0] as string).matchAll(/<rect[^>]*fill="([^"]+)"/g)].map(
        (m) => m[1] as string,
      )
    }
    const PRIMARY = 'var(--color-primary)'
    const RED = /^rgb\(/

    it('takes no side by default: one hue, two strengths', () => {
      const [start, up, down, end] = fills()
      expect([start, end]).toEqual([PRIMARY, PRIMARY])
      expect(up).toBe('var(--color-secondary)')
      expect(down).toContain('var(--color-secondary)')
      expect(down).not.toBe(up)
    })

    it('turns the unfavorable direction red', () => {
      expect(fills({ favorable: 'increase' })[2]).toMatch(RED)
      expect(fills({ favorable: 'increase' })[1]).toBe('var(--color-secondary)')
      expect(fills({ favorable: 'decrease' })[1]).toMatch(RED)
      expect(fills({ favorable: 'decrease' })[2]).toBe('var(--color-secondary)')
    })

    it('paints a highlighted step primary and the rest grey', () => {
      const [start, up, down, end] = fills({ highlight: { category: 'Up' } })
      expect(up).toBe(PRIMARY)
      for (const other of [start, down, end]) expect(other).toContain('--color-foreground')
    })

    it('keeps the colors of the steps when only totals are highlighted', () => {
      const [start, up, down, end] = fills({ highlight: { category: 'End' } })
      expect(start).toContain('--color-foreground')
      expect([up, end]).toEqual(['var(--color-secondary)', PRIMARY])
      expect(down).toContain('--color-secondary')
    })

    it('lets a tone per bar win over everything', () => {
      const tones = { Down: 'accent' }
      const extra = { tones, favorable: 'increase', highlight: { category: 'Up' } }
      expect(fills(extra)[2]).toBe('var(--color-accent)')
    })
  })

  it('gives bad news a red of its own, and a grey when the brand is red', () => {
    const base = { secondary: '#5B7C99', classic: '#FFFFFF' }
    expect(makePalette({ ...base, primary: '#0B2545', accent: '#0F8B8D' }).bad().css).toMatch(
      /^rgb\(/,
    )
    expect(makePalette({ ...base, primary: '#2C5F4A', accent: '#C4532F' }).bad().css).toBe(
      'var(--color-accent)',
    )
    expect(makePalette({ ...base, primary: '#FF2E88', accent: '#C7FF3D' }).bad().css).toContain(
      '--color-foreground',
    )
  })

  it('stands notes clear of the value they are about, tied by a line', () => {
    const at = (svg: string, text: string, axis: 'x' | 'y') =>
      Number(new RegExp(`<text[^>]* ?${axis}="([\\d.]+)"[^>]*>${text}<`).exec(svg)?.[1])
    const chart = {
      type: 'chart',
      categories: ['A', 'B'],
      series: [{ values: [5, 7] }],
      annotations: [{ category: 'B', text: 'Note' }],
    }
    const plain = { ...chart, annotations: undefined }
    for (const kind of ['column', 'waterfall', 'bar', 'line']) {
      const lines = (block: object) =>
        (svgs(render({ ...block, kind })).at(-1) as string).match(/<line /g)?.length ?? 0
      expect(lines(chart), kind).toBe(lines(plain) + 1)
    }
    const column = svgs(render({ ...chart, kind: 'column' })).at(-1) as string
    expect(at(column, '7', 'y') - at(column, 'Note', 'y')).toBeGreaterThan(45)
    const bar = svgs(render({ ...chart, kind: 'bar' })).at(-1) as string
    expect(at(bar, 'Note', 'x') - at(bar, '7', 'x')).toBeGreaterThan(45)
  })

  it('gives bar names one line where there is room, else two balanced ones', () => {
    const names = (name: string) => {
      const out = render({
        type: 'chart',
        kind: 'bar',
        categories: [name],
        series: [{ values: [1] }],
      })
      const svg = svgs(out).find((s) => s.includes('data-drawing="md-360"')) as string
      return [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]).filter((t) => t !== '1')
    }
    expect(names('Account opening too slow')).toEqual(['Account opening too slow'])
    expect(names('Loan applications far under the plan')).toEqual([
      'Loan applications',
      'far under the plan',
    ])
  })

  const growing = {
    type: 'chart',
    kind: 'column',
    categories: ['2023', '2024', '2025', '2026'],
    series: [{ values: [50, 60, 72, 90] }],
  } as const
  const model = (block: object) =>
    makeModel(block as ChartBlock, makePalette(ctx.colors), {
      width: 1000,
      height: 500,
      fixed: false,
    })

  it('computes growth as a CAGR over years, and as a plain change otherwise', () => {
    const text = (from: string, to: string, label?: string) =>
      growthText(model(growing), { from, to, label })
    expect(text('2023', '2025')).toBe('CAGR +20%')
    expect(text('2023', '2024')).toBe('+20%')
    expect(text('2023', '2026', 'x1.8')).toBe('x1.8')
    const quarters = { ...growing, categories: ['Q1', 'Q2', 'Q3', 'Q4'] }
    expect(growthText(model(quarters), { from: 'Q4', to: 'Q1' })).toBe('\u221244%')
  })

  it('does not repeat the value of a reference line its label contains', () => {
    const m = model({ ...growing, unit: '$M' })
    expect(referenceText(m, 90, 'Break-even: 90')).toBe('Break-even: 90')
    expect(referenceText(m, 90, 'Plan $90M')).toBe('Plan $90M')
    expect(referenceText(m, 90, 'Plan 2026')).toBe('Plan 2026 $90M')
    expect(referenceText(m, 15.6, 'Target')).toBe('Target $15.6M')
    expect(referenceText(m, 90)).toBe('$90M')
  })

  it('marks forecasts on every kind that supports them', () => {
    expect(['2027', 'FY27', 'Q3', 'Q3 2027', 'Base case'].map(forecastName)).toEqual([
      '2027F',
      'FY27F',
      'Q3F',
      'Q3 2027F',
      'Base case',
    ])
    for (const kind of ['bar', 'column', 'stacked-bar', 'stacked-column', 'line', 'area']) {
      const out = render({ ...growing, kind, forecast_from: '2026' })
      const wide = svgs(out).at(-1) as string
      expect(wide).toContain('>2026F<')
      if (!kind.includes('bar')) expect(wide).toContain('>Forecast<')
      if (kind === 'line') expect(wide).toContain('stroke-dasharray="10 9"')
      for (const svg of svgs(out)) assertWellFormed(svg)
    }
  })

  it('keeps the baseline when the gridlines are off', () => {
    const lines = (gridlines: boolean) =>
      (
        svgs(render({ ...growing, kind: 'line', y_axis: { gridlines, show: true } }))[0] as string
      ).match(/<line /g)?.length ?? 0
    expect(lines(true)).toBeGreaterThan(1)
    expect(lines(false)).toBe(1)
  })

  it('colors a note like the mark it is about', () => {
    const out = render({
      ...growing,
      highlight: { category: '2026' },
      annotations: [{ category: '2023', text: 'Grey' }],
    })
    expect(svgs(out)[0]).toMatch(/<text(?![^>]*primary-text)[^>]*>Grey</)
  })

  it('names the category axis', () => {
    for (const kind of ['bar', 'column', 'line', 'waterfall']) {
      const out = render({ ...growing, kind, x_axis: { label: 'Year' } })
      for (const svg of svgs(out)) expect(svg).toContain('>Year<')
    }
  })

  it('names the value axis above the plot', () => {
    const out = render({ ...CASES.line, kind: 'line', y_axis: { label: 'Orders' } })
    for (const svg of svgs(out)) expect(svg).toContain('>Orders<')
  })

  it.each(Object.entries(CASES))('renders %s as well-formed, escaped svg', (kind, block) => {
    const out = render({ ...block, kind })
    expect(out).not.toContain('<script>')
    expect(out).not.toMatch(/NaN|Infinity|undefined/)
    const all = svgs(out)
    expect(all).toHaveLength(CHART_DRAWINGS.length)
    for (const svg of all) assertWellFormed(svg)
    expect(out).toMatch(/role="img" aria-label="[^"]+\. [^"]+"/)
  })

  it('uses theme variables only, never literal colors', () => {
    for (const [kind, block] of Object.entries(CASES)) {
      const out = render({ ...block, kind }).replaceAll('var(--color-foreground, #1c1c1c)', '')
      expect(out).not.toMatch(/(fill|stroke)="[^"]*#[0-9a-f]{3,6}/i)
    }
  })

  it('paints the highlight in primary and everything else neutral', () => {
    const out = render({
      type: 'chart',
      kind: 'column',
      categories: ['A', 'B', 'C'],
      series: [{ name: 'x', values: [1, 2, 3] }],
      highlight: { category: 'B' },
    })
    const fills = [...(svgs(out)[1] as string).matchAll(/<rect[^>]*fill="([^"]+)"/g)].map(
      (m) => m[1],
    )
    expect(fills[1]).toBe('var(--color-primary)')
    expect(fills[0]).toContain('--color-foreground')
    expect(fills[2]).toBe(fills[0])
  })

  it('hides the value axis when marks are labelled and shows it when they are not', () => {
    const base = { type: 'chart', kind: 'column', categories: ['A'], series: [{ values: [7] }] }
    expect(svgs(render(base)).at(-1)).not.toContain('>6<')
    expect(svgs(render({ ...base, value_labels: false })).at(-1)).toContain('>6<')
  })

  it('sorts categories together with their values', () => {
    const out = render({
      type: 'chart',
      kind: 'bar',
      categories: ['Low', 'High'],
      series: [{ values: [1, 9] }],
      sort: 'desc',
    })
    expect(out.indexOf('>High<')).toBeLessThan(out.indexOf('>Low<'))
  })

  it('ends on the right edge, whatever stands there', () => {
    const growth = [
      { name: 'Subscriptions', values: [14, 29, 81] },
      { name: 'Services', values: [18, 18, 26] },
    ]
    for (const kind of ['stacked-column', 'line', 'area', 'column', 'bar', 'stacked-bar']) {
      for (const legend of ['auto', 'right', 'none']) {
        const out = render({
          type: 'chart',
          kind,
          categories: ['2023', '2024', '2025'],
          series: growth,
          legend,
        })
        for (const svg of svgs(out)) {
          const width = Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1])
          const ends = [
            ...[...svg.matchAll(/<text x="([\d.]+)"([^>]*)>([^<]*)</g)].map((m) => {
              const size = Number(/font-size="([\d.]+)"/.exec(m[2] as string)?.[1])
              const weight = Number(/font-weight="(\d+)"/.exec(m[2] as string)?.[1] ?? 400)
              const w = textWidth(m[3] as string, size, weight)
              const anchor = /text-anchor="(\w+)"/.exec(m[2] as string)?.[1]
              return Number(m[1]) + (anchor === 'end' ? 0 : anchor === 'middle' ? w / 2 : w)
            }),
            ...[...svg.matchAll(/ x2="([\d.]+)"/g)].map((m) => Number(m[1])),
          ]
          expect(Math.abs(Math.max(...ends) - width), `${kind} ${legend} ${width}`).toBeLessThan(5)
        }
      }
    }
  })

  it('keeps only the drawing that shows, and all of them when unsure', () => {
    const one = render({ ...growing })
    const page = `<p>a</p>${one}<p>b</p>${one}`
    const shown = (CHART_DRAWINGS[3] as (typeof CHART_DRAWINGS)[number]).name
    const kept = keepShownDrawings(page, [shown, null])
    expect(svgs(kept)).toHaveLength(1 + CHART_DRAWINGS.length)
    const only = svgs(kept)[0] as string
    expect(only).not.toContain('data-drawing')
    expect(only).toBe((svgs(one)[3] as string).replace(` data-drawing="${shown}"`, ''))
    expect(keepShownDrawings(page, [shown, shown])).toContain('<p>b</p>')
    // A count that does not match means the page was not the one measured.
    expect(keepShownDrawings(page, [shown])).toBe(page)
  })

  it('takes an explicit aspect as a ceiling', () => {
    const out = render({ ...CASES.column, kind: 'column', aspect: '21:9' })
    expect(out).toContain('data-drawing="lg-fixed"')
    // Flatter drawings stand by for a column without the height, none is taller.
    expect(out).toContain('data-drawing="lg-320"')
    for (const svg of svgs(out)) {
      const [, w, h] = /viewBox="0 0 (\d+) (\d+)/.exec(svg) ?? []
      expect(Number(w) / Number(h)).toBeGreaterThan(21 / 9 - 0.01)
    }
  })

  it('keeps the width of a row label free', () => {
    const label = (label_width: string) => render({ ...growing, label_width })
    expect(label('30%')).toContain('style="--label-width:30%"')
    expect(label('30%;color:red')).not.toContain('--label-width')
  })

  it.each([
    ['single point', { kind: 'line', categories: ['A'], series: [{ values: [5] }] }],
    ['gaps', { kind: 'line', categories: ['A', 'B', 'C'], series: [{ values: [5, null, 7] }] }],
    ['all zero', { kind: 'column', categories: ['A', 'B'], series: [{ values: [0, 0] }] }],
    ['all negative', { kind: 'bar', categories: ['A', 'B'], series: [{ values: [-3, -8] }] }],
    ['one slice', { kind: 'donut', categories: ['A'], series: [{ values: [5] }] }],
    ['one point', { kind: 'scatter', points: [{ x: 0, y: 0 }] }],
  ])('draws the degenerate case: %s', (_, block) => {
    const out = render({ type: 'chart', ...block })
    expect(svgs(out)).toHaveLength(CHART_DRAWINGS.length)
    expect(out).not.toMatch(/NaN|Infinity/)
  })

  it('explains an invalid chart instead of throwing', () => {
    const out = render({ type: 'chart', kind: 'column', categories: ['A'], series: [] })
    expect(out).toContain('verso-chart-error')
    expect(out).toContain('at least one entry in &quot;series&quot;')
  })
})
