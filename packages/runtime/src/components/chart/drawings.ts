// SVG text scales with its viewBox and a chart never reflows, so every chart is
// drawn for five widths (a narrow card up to a full slide) at several heights
// each, and CSS container queries show the drawing that fits the space it lands
// in: the full width, at the height that is nearest without going over.

export interface ChartDrawing {
  name: string
  width: number
  height: number
}

/** `from` is the container width in px at which a width takes over. */
export const CHART_WIDTHS = [
  { name: 'xs', width: 340, from: 0, heights: [210, 290, 390] },
  { name: 'sm', width: 480, from: 440, heights: [270, 370, 470, 560, 620] },
  { name: 'md', width: 640, from: 640, heights: [270, 360, 430, 490, 550] },
  { name: 'lg', width: 1000, from: 940, heights: [230, 320, 420, 510, 580, 640] },
  { name: 'xl', width: 1600, from: 1300, heights: [270, 350, 440, 540, 600, 655, 700] },
] as const

export const CHART_DRAWINGS: ChartDrawing[] = CHART_WIDTHS.flatMap(({ name, width, heights }) =>
  heights.map((height) => ({ name: `${name}-${height}`, width, height })),
)

// A drawing may be this much taller than its container before the next shorter
// one replaces it: it is then shown a touch narrower than the column.
const SLACK = 0.975

/** The container query rules that go with the drawings. Part of styles.css. */
export const chartDrawingRules = (): string =>
  CHART_WIDTHS.map(({ name, width, from, heights }, w) => {
    const next = CHART_WIDTHS[w + 1]
    const band = [
      from ? `(min-width: ${from}px)` : '',
      next ? `(max-width: ${next.from - 0.02}px)` : '',
    ]
      .filter(Boolean)
      .join(' and ')
    const show = (query: string, names: string[]) =>
      `@container chart ${query} {\n${names.map((d) => `  .verso-chart-svg[data-drawing="${d}"]`).join(',\n')} {\n    display: block;\n  }\n}`
    // Only the width is known in a box that grows with its content: a middle
    // height it is. Boxes with a height replace it with the one that fits.
    const middle = `${name}-${heights[Math.floor(heights.length / 2)]}`
    const ratio = (i: number) => `${width} / ${Math.round((heights[i] as number) * SLACK)}`
    return [
      show(band, [middle, `${name}-fixed`]),
      `@container chart ${band} and (min-aspect-ratio: 1 / 1000) {\n  .verso-chart-svg[data-drawing="${middle}"] {\n    display: none;\n  }\n}`,
      ...heights.map((height, i) => {
        const min = i + 1 < heights.length ? ` and (aspect-ratio > ${ratio(i + 1)})` : ''
        const max =
          i > 0 ? ` and (aspect-ratio <= ${ratio(i)})` : ' and (min-aspect-ratio: 1 / 1000)'
        return show(`${band}${max}${min}`, [`${name}-${height}`])
      }),
    ].join('\n')
  }).join('\n')
