import { ChartBlock, type ChartKind } from '@starside-io/verso-schema'
import { defineComponent } from '../../define.js'
import { escapeHtml, html, raw } from '../../html.js'
import { drawBar, drawStackedBar } from './bar.js'
import { drawColumn, drawStackedColumn } from './column.js'
import { drawDonut } from './donut.js'
import { drawLine, drawStackedArea } from './line.js'
import { type ChartModel, type Drawing, makeModel } from './model.js'
import { type Palette, makePalette } from './paint.js'
import { drawScatter } from './scatter.js'
import { n } from './svg.js'
import { drawWaterfall, waterfallSteps } from './waterfall.js'

// Every chart is drawn three times and CSS container queries show the variant
// that suits the space it lands in (a card, half a slide, a full slide). SVG
// text scales with its viewBox, so a single drawing would have tiny labels in a
// column and shouting ones across a full slide.
const VARIANTS = [
  { name: 'sm', width: 640, height: 470 },
  { name: 'md', width: 1000, height: 620 },
  { name: 'lg', width: 1600, height: 660 },
] as const

const RATIO: Record<NonNullable<ChartBlock['aspect']>, number> = {
  '16:9': 9 / 16,
  '4:3': 3 / 4,
  '1:1': 1,
  '21:9': 9 / 21,
}

const DRAW: Record<ChartKind, (m: ChartModel) => Drawing> = {
  bar: drawBar,
  column: drawColumn,
  'stacked-bar': drawStackedBar,
  'stacked-column': drawStackedColumn,
  line: drawLine,
  area: (m) => (m.series.length > 1 ? drawStackedArea(m) : drawLine(m)),
  donut: drawDonut,
  waterfall: drawWaterfall,
  scatter: drawScatter,
}

const NAMES: Record<ChartKind, string> = {
  bar: 'Bar chart',
  column: 'Column chart',
  'stacked-bar': 'Stacked bar chart',
  'stacked-column': 'Stacked column chart',
  line: 'Line chart',
  area: 'Area chart',
  donut: 'Donut chart',
  waterfall: 'Waterfall chart',
  scatter: 'Scatter plot',
}

/** The data as a sentence, for screen readers. */
const describe = (m: ChartModel): string => {
  const { block, categories, series, format } = m
  if (block.kind === 'scatter') {
    const points = (block.points ?? []).map((p) => `${p.label ?? 'point'} (${p.x}, ${p.y})`)
    return `${points.join(', ')}.`
  }
  if (block.kind === 'waterfall') {
    const steps = waterfallSteps(block.series?.[0]?.values ?? [], block.totals)
    return `${steps
      .map((s, i) =>
        s.total
          ? `${categories[i]} total ${format(s.to)}`
          : `${categories[i]} ${format(s.to - s.from, { signed: true })}`,
      )
      .join(', ')}.`
  }
  return series
    .map((s) => {
      const values = s.values.map(
        (v, i) => `${categories[i]} ${v === null ? 'no data' : format(v)}`,
      )
      return `${s.name ? `${s.name}: ` : ''}${values.join(', ')}.`
    })
    .join(' ')
}

export const renderChartSvg = (
  block: ChartBlock,
  palette: Palette,
  variant: (typeof VARIANTS)[number],
): string => {
  const { width } = variant
  const fixed = !!block.aspect
  const height = block.aspect ? Math.round(width * RATIO[block.aspect]) : variant.height
  const model = makeModel(block, palette, { width, height, fixed })
  const drawing = DRAW[block.kind](model)
  const title = block.title ?? NAMES[block.kind]
  return `<svg class="verso-chart-svg" data-variant="${variant.name}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${n(drawing.height)}" preserveAspectRatio="xMidYMid meet" role="img" font-family="inherit"><title>${escapeHtml(title)}</title><desc>${escapeHtml(describe(model))}</desc>${drawing.body}</svg>`
}

export const Chart = defineComponent<ChartBlock>({
  name: 'chart',
  render: (props, ctx) => {
    // Decks can reach the renderer without schema validation (live edits), so
    // a broken chart explains itself on the slide instead of throwing.
    const parsed = ChartBlock.safeParse(props)
    if (!parsed.success) {
      const problems = parsed.error.issues.map(
        (i) => html`<li>${i.path.length ? `${i.path.join('.')}: ` : ''}${i.message}</li>`,
      )
      return html`<div class="verso-chart-error" role="alert"><p>This chart cannot be drawn</p><ul>${problems}</ul></div>`
    }
    const block = parsed.data
    const palette = makePalette(ctx.colors, {
      strokes: block.kind === 'line',
    })
    const svg = VARIANTS.map((v) => renderChartSvg(block, palette, v)).join('')
    return html`<figure class="verso-chart" data-kind="${block.kind}">${
      block.title ? html`<figcaption class="verso-chart-title">${block.title}</figcaption>` : ''
    }${raw(svg)}${
      block.source ? html`<p class="verso-chart-source">Source: ${block.source}</p>` : ''
    }</figure>`
  },
})
