// SVG text scales with its viewBox and a chart never reflows, so every chart is
// drawn for six widths (a narrow card up to a full slide) at several heights
// each, and CSS container queries show the drawing that fits the space it lands
// in: the full width, at the height that is nearest without going over.

export interface ChartDrawing {
  name: string
  width: number
  height: number
}

/**
 * `from` is the container width in px at which a width takes over, `middle` the
 * height to show where only the width is known. The lowest height still spans
 * the flattest plot there is (`FLATTEST`). A drawing is shown at 0.9 to 1.45
 * times its size, so labels keep a readable one.
 */
export const CHART_WIDTHS = [
  { name: 'xs', width: 340, from: 0, middle: 210, heights: [120, 160, 210, 290, 390] },
  { name: 'sm', width: 480, from: 440, middle: 370, heights: [120, 190, 270, 370, 470, 560, 620] },
  {
    name: 'md',
    width: 640,
    from: 640,
    middle: 360,
    heights: [108, 150, 200, 270, 315, 360, 430, 490, 550],
  },
  {
    name: 'lg',
    width: 1000,
    from: 940,
    middle: 320,
    heights: [122, 185, 230, 275, 320, 370, 420, 465, 510, 580, 640],
  },
  {
    name: 'wide',
    width: 1320,
    from: 1300,
    middle: 380,
    heights: [137, 180, 225, 265, 305, 345, 390, 435, 480, 530, 580, 630],
  },
  {
    name: 'xl',
    width: 1600,
    from: 1540,
    middle: 440,
    heights: [147, 180, 215, 270, 310, 350, 395, 440, 490, 540, 600, 655, 700],
  },
] as const

/** Least height of a plot in px, set in chart.css. Below it the slide shrinks. */
export const FLATTEST = 160

export const CHART_DRAWINGS: ChartDrawing[] = CHART_WIDTHS.flatMap(({ name, width, heights }) =>
  heights.map((height) => ({ name: `${name}-${height}`, width, height })),
)

/**
 * The drawings of a chart with an explicit aspect. `fixed` has exactly that
 * shape, for a box that grows with its content. Where the height is given the
 * chart spans the column and the aspect is only a ceiling, so the drawings that
 * are flatter stand by, the lowest cut down to it.
 */
export const aspectDrawings = (ratio: number): ChartDrawing[] =>
  CHART_WIDTHS.flatMap(({ name, width, heights }) => {
    const ceiling = Math.round(width * ratio)
    return [
      { name: `${name}-fixed`, width, height: ceiling },
      ...heights
        // Rounding may ask for a drawing a hair above the ceiling.
        .filter((h, i) => i === 0 || h <= ceiling * 1.05)
        .map((h) => ({ name: `${name}-${h}`, width, height: Math.min(h, ceiling) })),
    ]
  })

// A drawing is never taller than its container: it would be shown narrower than
// the column and miss the right margin of the slide.

/** The container query rules that go with the drawings. Part of styles.css. */
export const chartDrawingRules = (): string =>
  CHART_WIDTHS.map(({ name, width, from, middle: middleHeight, heights }, w) => {
    const next = CHART_WIDTHS[w + 1]
    const band = [
      from ? `(min-width: ${from}px)` : '',
      next ? `(max-width: ${next.from - 0.02}px)` : '',
    ]
      .filter(Boolean)
      .join(' and ')
    const show = (query: string, names: string[]) =>
      `@container chart ${query} {\n${names.map((d) => `  .verso-chart-svg[data-drawing="${d}"]`).join(',\n')} {\n    display: block;\n  }\n}`
    // Only the width is known in a box that grows with its content: a low
    // height it is, or the shape the author asked for. Boxes with a height
    // replace either with the one that fits.
    const middle = `.verso-chart-svg[data-drawing="${name}-${middleHeight}"]`
    const fixed = `.verso-chart-svg[data-drawing="${name}-fixed"]`
    const ratio = (i: number) => `${width} / ${heights[i]}`
    return [
      `@container chart ${band} {\n  ${fixed},\n  :where(.verso-chart:not([data-aspect])) ${middle} {\n    display: block;\n  }\n}`,
      `@container chart ${band} and (min-aspect-ratio: 1 / 1000) {\n  ${fixed},\n  ${middle} {\n    display: none;\n  }\n}`,
      ...heights.map((height, i) => {
        const min = i + 1 < heights.length ? ` and (aspect-ratio > ${ratio(i + 1)})` : ''
        const max =
          i > 0 ? ` and (aspect-ratio <= ${ratio(i)})` : ' and (min-aspect-ratio: 1 / 1000)'
        return show(`${band}${max}${min}`, [`${name}-${height}`])
      }),
    ].join('\n')
  }).join('\n')

const SVG = /<svg class="verso-chart-svg" data-drawing="([^"]+)"[\s\S]*?<\/svg>/g
const PLOT =
  /(<div class="verso-chart-plot"[^>]*>)((?:<svg class="verso-chart-svg"[\s\S]*?<\/svg>)+)/g

/**
 * Drop the drawings that do not show. `shown` names the visible drawing of each
 * chart in document order, null where none was visible. The one that stays loses
 * its `data-drawing`, so no container query can hide it: in a box that turns out
 * a little different it scales instead. Charts without a match keep them all.
 */
export const keepShownDrawings = (html: string, shown: readonly (string | null)[]): string => {
  if ([...html.matchAll(PLOT)].length !== shown.length) return html
  let chart = 0
  return html.replace(PLOT, (all, open: string, drawings: string) => {
    const name = shown[chart++]
    const kept = [...drawings.matchAll(SVG)].find((m) => m[1] === name)
    return kept ? open + kept[0].replace(` data-drawing="${name}"`, '') : all
  })
}
