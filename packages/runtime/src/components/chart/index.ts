import { ChartBlock, type ChartKind } from '@starside-io/verso-schema'
import { cssLength } from '../../css-value.js'
import { defineComponent } from '../../define.js'
import { html, raw } from '../../html.js'
import { brokenBlock } from '../broken.js'
import { drawBar, drawStackedBar } from './bar.js'
import { drawColumn, drawStackedColumn } from './column.js'
import { drawDonut } from './donut.js'
import { CHART_DRAWINGS, type ChartDrawing, aspectDrawings } from './drawings.js'
import { drawLine, drawStackedArea } from './line.js'
import { type ChartModel, type Drawing, type Insets, makeModel, sorted } from './model.js'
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

const isHorizontal = ({ kind }: ChartBlock): boolean => kind === 'bar' || kind === 'stacked-bar'

/** Names of the two axes, and the height their rows take off the drawing. */
const axisTitles = (block: ChartBlock) => {
  const title = AXIS_TITLED.has(block.kind) ? block.y_axis?.label : undefined
  // The name of the category axis: under the columns, or above the row names.
  const categories = AXIS_TITLED.has(block.kind) ? block.x_axis?.label : undefined
  const isBar = isHorizontal(block)
  return {
    title,
    categories,
    head: title || (categories && isBar) ? AXIS_TITLE : 0,
    foot: categories && !isBar ? AXIS_TITLE - 4 : 0,
  }
}

const isUpright = ({ kind }: ChartBlock): boolean => kind === 'column' || kind === 'stacked-column'

/** Bars next to each other in one row. Their number decides how high rows may get. */
const lanesOf = (block: ChartBlock): number =>
  block.kind === 'bar' ? (block.series?.length ?? 1) : 1

/**
 * Whether two charts on a slide show the same rows (or columns) in the same
 * order. The reader then looks across from one to the other, so their plots
 * have to line up.
 */
export const areChartPeers = (a: ChartBlock, b: ChartBlock): boolean =>
  !!a.categories?.length &&
  a.aspect === b.aspect &&
  ((isHorizontal(a) && isHorizontal(b) && lanesOf(a) === lanesOf(b)) ||
    (isUpright(a) && isUpright(b))) &&
  JSON.stringify(sorted(a).categories) === JSON.stringify(sorted(b).categories)

/**
 * Rows, slices and names stacked beside a plot need a height of their own. In a
 * flatter space such a drawing gets smaller as a whole instead of running
 * together.
 */
const leastHeight = (block: ChartBlock, { width, height }: ChartDrawing): number => {
  if (block.aspect) return height
  const rows = (block.categories?.length ?? 1) * lanesOf(block)
  if (isHorizontal(block)) return Math.min(rows * 24 + 40, width)
  if (block.kind === 'donut') return Math.min(200, width)
  const named = block.kind.startsWith('stacked') && block.legend !== 'none'
  return named ? Math.min((block.series?.length ?? 1) * 34 + 60, 260) : height
}

const renderSvg = (
  block: ChartBlock,
  palette: Palette,
  drawing: ChartDrawing,
  fixed: boolean,
  { peers = [], showCategories = true }: ChartSetting,
): string => {
  const { name, width } = drawing
  const height = Math.max(drawing.height, leastHeight(block, drawing))
  const { title, categories, head, foot } = axisTitles(block)
  const isBar = isHorizontal(block)
  // What the plot next door needs around it is kept free here as well.
  const reserve: Insets = { top: 0, bottom: 0 }
  for (const peer of peers) {
    const own = axisTitles(peer)
    const size = { width, height: height - own.head - own.foot, fixed }
    const { insets } = DRAW[peer.kind](makeModel(peer, palette, size, showCategories))
    reserve.top = Math.max(reserve.top, own.head + (insets?.top ?? 0) - head)
    reserve.bottom = Math.max(reserve.bottom, own.foot + (insets?.bottom ?? 0) - foot)
    if (insets?.labels) reserve.labels = Math.min(insets.labels, reserve.labels ?? insets.labels)
  }
  const size = { width, height: height - head - foot, fixed, reserve }
  const model = makeModel(block, palette, size, showCategories)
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

/** What a chart takes over from the slide around it. */
export interface ChartSetting {
  /** Charts beside this one that show the same categories. */
  peers?: readonly ChartBlock[]
  /** False when the table under the chart carries their names. */
  showCategories?: boolean
}

/** Every drawing of a chart. An explicit aspect limits how tall they get. */
export const renderChartSvgs = (
  block: ChartBlock,
  palette: Palette,
  setting: ChartSetting = {},
): string[] => {
  const { aspect } = block
  if (!aspect) return CHART_DRAWINGS.map((d) => renderSvg(block, palette, d, false, setting))
  return aspectDrawings(RATIO[aspect]).map((d) => renderSvg(block, palette, d, true, setting))
}

export const Chart = defineComponent<ChartBlock>({
  name: 'chart',
  render: (props, ctx) => {
    const parsed = ChartBlock.safeParse(props)
    if (!parsed.success) return brokenBlock('chart', parsed.error)
    const block = parsed.data
    const palette = makePalette(ctx.colors, {
      strokes: block.kind === 'line',
    })
    const gutter = cssLength(block.label_width)
    const peers = (ctx.chart?.peers ?? []).flatMap((p) => {
      const peer = ChartBlock.safeParse(p)
      return peer.success && areChartPeers(block, peer.data) ? [peer.data] : []
    })
    const showCategories = block.x_axis?.show ?? !ctx.chart?.namedBelow
    const svg = withFont(ctx.bodyFont, () =>
      renderChartSvgs(block, palette, { peers, showCategories }).join(''),
    )
    return html`<figure class="verso-chart" data-kind="${block.kind}"${block.aspect ? raw(` data-aspect style="--ratio:${n(100 / RATIO[block.aspect])}"`) : ''}>${
      block.title ? html`<figcaption class="verso-chart-title">${block.title}</figcaption>` : ''
    }<div class="verso-chart-plot"${gutter ? html` style="--label-width:${gutter}"` : ''} role="img" aria-label="${block.title ?? NAMES[block.kind]}. ${describe(makeModel(block, palette, { width: 1, height: 1, fixed: false }))}">${raw(svg)}</div>${
      block.source ? html`<p class="verso-chart-source">Source: ${block.source}</p>` : ''
    }</figure>`
  },
})

export { CHART_DRAWINGS, CHART_WIDTHS, chartDrawingRules, keepShownDrawings } from './drawings.js'
