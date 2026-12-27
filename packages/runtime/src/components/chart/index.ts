import { ChartBlock, type ChartKind } from '@starside-io/verso-schema'
import { defineComponent } from '../../define.js'
import { html, raw } from '../../html.js'
import { drawBar, drawStackedBar } from './bar.js'
import { drawColumn, drawStackedColumn } from './column.js'
import { drawDonut } from './donut.js'
import { CHART_DRAWINGS, CHART_WIDTHS, type ChartDrawing } from './drawings.js'
import { drawLine, drawStackedArea } from './line.js'
import { type ChartModel, type Drawing, makeModel } from './model.js'
import { type Palette, makePalette } from './paint.js'
import { drawScatter } from './scatter.js'
import { FONT, label, n } from './svg.js'
import { truncate, withFont } from './text.js'
import { drawWaterfall, waterfallSteps } from './waterfall.js'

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

// The value axis of a scatter chart draws its own title.
const AXIS_TITLED: ReadonlySet<ChartKind> = new Set([
  'bar',
  'column',
  'stacked-bar',
  'stacked-column',
  'line',
  'area',
  'waterfall',
])
const AXIS_TITLE = 38
type Anchor = 'start' | 'middle' | 'end'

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

const renderSvg = (
  block: ChartBlock,
  palette: Palette,
  drawing: ChartDrawing,
  fixed: boolean,
): string => {
  const { name, width, height } = drawing
  const title = AXIS_TITLED.has(block.kind) ? block.y_axis?.label : undefined
  // The name of the category axis: under the columns, or above the row names.
  const categories = AXIS_TITLED.has(block.kind) ? block.x_axis?.label : undefined
  const isBar = block.kind === 'bar' || block.kind === 'stacked-bar'
  const head = title || (categories && isBar) ? AXIS_TITLE : 0
  const foot = categories && !isBar ? AXIS_TITLE - 4 : 0
  const model = makeModel(block, palette, { width, height: height - head - foot, fixed })
  const { body, height: drawn } = DRAW[block.kind](model)
  const axisName = (text: string, x: number, y: number, room: number, anchor: Anchor) =>
    label(x, y, truncate(text, room, FONT.axis, 600), {
      size: FONT.axis,
      weight: 600,
      opacity: 0.85,
      anchor,
    })
  const both = isBar && !!title && !!categories
  let titles = ''
  if (categories && isBar)
    titles += axisName(categories, 0, 11, both ? width * 0.48 : width, 'start')
  if (title) {
    titles += both
      ? axisName(title, width, 11, width * 0.48, 'end')
      : axisName(title, 0, 11, width, 'start')
  }
  if (categories && !isBar) {
    titles += axisName(categories, width / 2, head + drawn + foot - 12, width, 'middle')
  }
  const content = head ? `${titles}<g transform="translate(0 ${head})">${body}</g>` : titles + body
  return `<svg class="verso-chart-svg" data-drawing="${name}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${n(drawn + head + foot)}" preserveAspectRatio="xMinYMid meet" fill="currentColor" font-family="inherit" aria-hidden="true">${content}</svg>`
}

/** Every drawing of a chart. An explicit aspect leaves only the widths to pick from. */
export const renderChartSvgs = (block: ChartBlock, palette: Palette): string[] => {
  const { aspect } = block
  if (!aspect) return CHART_DRAWINGS.map((d) => renderSvg(block, palette, d, false))
  return CHART_WIDTHS.map(({ name, width }) =>
    renderSvg(
      block,
      palette,
      { name: `${name}-fixed`, width, height: Math.round(width * RATIO[aspect]) },
      true,
    ),
  )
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
    const svg = withFont(ctx.bodyFont, () => renderChartSvgs(block, palette).join(''))
    return html`<figure class="verso-chart" data-kind="${block.kind}"${block.aspect ? raw(` data-aspect style="--ratio:${n(100 / RATIO[block.aspect])}"`) : ''}>${
      block.title ? html`<figcaption class="verso-chart-title">${block.title}</figcaption>` : ''
    }<div class="verso-chart-plot" role="img" aria-label="${block.title ?? NAMES[block.kind]}. ${describe(makeModel(block, palette, { width: 1, height: 1, fixed: false }))}">${raw(svg)}</div>${
      block.source ? html`<p class="verso-chart-source">Source: ${block.source}</p>` : ''
    }</figure>`
  },
})

export { CHART_DRAWINGS, CHART_WIDTHS, chartDrawingRules, keepShownDrawings } from './drawings.js'
