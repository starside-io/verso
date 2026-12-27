import { MatrixBlock, type MatrixItem } from '@starside-io/verso-schema'
import { defineComponent } from '../define.js'
import { html } from '../html.js'
import { inline, inlineToPlainText } from '../inline.js'
import { brokenBlock } from './broken.js'
import { textWidth, wrap } from './chart/text.js'

// Labels are placed for the smallest plot a matrix is likely to get. Positions
// spread out in a larger one while the type stays the same, so labels that do
// not touch here do not touch there either.
const PLOT = { width: 720, height: 430 }
const TYPE = 25
const LINE = TYPE * 1.2
/** `max-width` of a label in matrix.css, in em. */
const LABEL_EM = 10.5
/** From the middle of a dot to its label. */
const REACH = 20
const DOT = 14

type Side = 'right' | 'left' | 'top' | 'bottom'
const SIDES: Side[] = ['right', 'left', 'top', 'bottom']

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

const outside = (b: Box): number =>
  b.w * b.h - overlap(b, { x: 0, y: 0, w: PLOT.width, h: PLOT.height })

interface QuadrantName {
  corner: string
  text: string
  /** Printed beside the middle line, because a dot sits in the outer corner. */
  inner: boolean
  box: Box
}

const placeQuadrants = (quadrants: MatrixBlock['quadrants'], dots: Box[]): QuadrantName[] =>
  Object.entries(quadrants ?? {}).map(([corner, text]) => {
    const w = textWidth(inlineToPlainText(text), TYPE, 600)
    const isLeft = corner.endsWith('left')
    const y = corner.startsWith('top') ? 0 : PLOT.height - LINE
    const outer = { x: isLeft ? 0 : PLOT.width - w, y, w, h: LINE }
    const inner = { ...outer, x: isLeft ? PLOT.width / 2 - 20 - w : PLOT.width / 2 + 20 }
    const hits = (box: Box) => dots.some((d) => overlap(d, box) > 0)
    const moved = hits(outer) && !hits(inner)
    return { corner, text, inner: moved, box: moved ? inner : outer }
  })

/** The side of its dot on which each label is printed, and the place of the quadrant names. */
export const placeLabels = (
  items: readonly MatrixItem[],
  quadrants?: MatrixBlock['quadrants'],
): { sides: Side[]; names: QuadrantName[] } => {
  const at = items.map((i) => ({ x: i.x * PLOT.width, y: (1 - i.y) * PLOT.height }))
  const dots = at.map(({ x, y }) => ({ x: x - DOT, y: y - DOT, w: 2 * DOT, h: 2 * DOT }))
  const names = placeQuadrants(quadrants, dots)
  const taken: Box[] = [
    ...names.map((n) => n.box),
    ...dots,
    // The lines between the quadrants. Thin, so they only settle near ties.
    { x: PLOT.width / 2 - 2, y: 0, w: 4, h: PLOT.height },
    { x: 0, y: PLOT.height / 2 - 2, w: PLOT.width, h: 4 },
  ]
  const sides: Side[] = items.map(() => 'right')
  // The highlighted labels choose first.
  const order = items
    .map((_, i) => i)
    .sort((a, b) => Number(items[b]?.highlight ?? false) - Number(items[a]?.highlight ?? false))
  for (const i of order) {
    const { x, y } = at[i] as { x: number; y: number }
    const weight = items[i]?.highlight ? 600 : 400
    const rows = wrap(inlineToPlainText(items[i]?.label), LABEL_EM * TYPE, TYPE, 3, weight)
    const w = Math.max(...rows.map((r) => textWidth(r, TYPE, weight)), 0)
    const h = rows.length * LINE
    const boxes: Record<Side, Box> = {
      right: { x: x + REACH, y: y - h / 2, w, h },
      left: { x: x - REACH - w, y: y - h / 2, w, h },
      top: { x: x - w / 2, y: y - REACH - h, w, h },
      bottom: { x: x - w / 2, y: y + REACH, w, h },
    }
    const cost = (side: Side) =>
      3 * outside(boxes[side]) + taken.reduce((sum, t) => sum + overlap(boxes[side], t), 0)
    const best = SIDES.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    sides[i] = best
    taken.push(boxes[best])
  }
  return { sides, names }
}

const percent = (v: number): string => `${Math.round(v * 1000) / 10}%`

export const Matrix = defineComponent<MatrixBlock>({
  name: 'matrix',
  render: (props) => {
    const parsed = MatrixBlock.safeParse(props)
    if (!parsed.success) return brokenBlock('matrix', parsed.error)
    const { x_axis: x, y_axis: y, quadrants, items } = parsed.data
    const { sides, names } = placeLabels(items, quadrants)
    const axis = (name: 'x' | 'y', a: typeof x) =>
      html`<div class="verso-matrix-axis" data-axis="${name}"><span>${inline(a.low ?? 'Low')}</span><span class="verso-matrix-axis-label">${inline(a.label)}</span><span>${inline(a.high ?? 'High')}</span></div>`
    const plain = inlineToPlainText
    const summary = items
      .map(
        (i) =>
          `${plain(i.label)} (${plain(x.label)} ${percent(i.x)}, ${plain(y.label)} ${percent(i.y)})`,
      )
      .join(', ')
    return html`<div class="verso-matrix"${items.some((i) => i.highlight) ? html` data-focus` : ''}>${axis('y', y)}<div class="verso-matrix-plot" role="img" aria-label="Matrix. ${summary}.">${names.map(
      ({ corner, text, inner }) =>
        html`<span class="verso-matrix-quadrant" data-corner="${corner}"${inner ? html` data-inner` : ''}>${inline(text)}</span>`,
    )}<div class="verso-matrix-items">${items.map(
      (item, i) =>
        html`<div class="verso-matrix-item${item.highlight ? ' is-highlight' : ''}" data-side="${sides[i] as Side}" style="left:${percent(item.x)};top:${percent(1 - item.y)}"><span class="verso-matrix-label">${inline(item.label)}</span></div>`,
    )}</div></div>${axis('x', x)}</div>`
  },
})
