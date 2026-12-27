import { escapeHtml } from '../../html.js'
import type { Paint } from './paint.js'
import { textWidth } from './text.js'

/** The color a chart is drawn on. Tinted cards set their own. */
export const PAPER = 'var(--chart-paper, var(--color-background))'

// Type sizes in viewBox units. Every drawing is shown at roughly the
// width it was made for, so units are near px.
export const FONT = { value: 23, total: 24, category: 22, axis: 21, note: 21, min: 18 } as const
export const LINE = 1.18

export const n = (v: number): string => String(Math.round(v * 10) / 10)

export interface TextStyle {
  size: number
  weight?: number
  anchor?: 'start' | 'middle' | 'end'
  fill?: string
  opacity?: number
  /** Outline in the page color, for text that may cross a line or a mark. */
  halo?: boolean
}

/** One line of text. `y` is the vertical centre, not the baseline. */
export const label = (x: number, y: number, text: string, s: TextStyle): string => {
  const attrs = [
    `x="${n(x)}"`,
    `y="${n(y + s.size * 0.355)}"`,
    `font-size="${n(s.size)}"`,
    s.weight ? `font-weight="${s.weight}"` : '',
    s.anchor && s.anchor !== 'start' ? `text-anchor="${s.anchor}"` : '',
    s.fill ? `fill="${s.fill}"` : '',
    s.opacity ? `fill-opacity="${s.opacity}"` : '',
    s.halo ? `stroke="${PAPER}" stroke-width="6" stroke-linejoin="round" paint-order="stroke"` : '',
  ]
  return `<text ${attrs.filter(Boolean).join(' ')}>${escapeHtml(text)}</text>`
}

/** Several lines, vertically centred on `y`. */
export const lines = (x: number, y: number, rows: readonly string[], s: TextStyle): string => {
  const step = s.size * LINE
  const top = y - ((rows.length - 1) * step) / 2
  return rows.map((r, i) => label(x, top + i * step, r, s)).join('')
}

/** Page color behind text that has to sit on a gridline. */
export const plate = (x: number, y: number, w: number, h: number): string =>
  rect(x - 5, y - 1, w + 10, h + 2, PAPER)

/** A bar or column segment. Forecasts get a light fill and a thin outline. */
export const bar = (
  x: number,
  y: number,
  w: number,
  h: number,
  { css, faint }: Paint,
  forecast = false,
): string => {
  if (!forecast || w <= 4 || h <= 4) return rect(x, y, w, h, forecast ? faint : css)
  return `<rect x="${n(x + 1)}" y="${n(y + 1)}" width="${n(w - 2)}" height="${n(h - 2)}" fill="${faint}" stroke="${css}" stroke-width="2"/>`
}

export const rect = (x: number, y: number, w: number, h: number, fill: string): string =>
  w <= 0 || h <= 0
    ? ''
    : `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"/>`

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  { opacity = 1, width = 1.5, stroke = 'currentColor', dash = '', offset = 0 } = {},
): string =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}${offset ? ` stroke-dashoffset="${n(offset)}"` : ''}/>`

export const gridline = (x1: number, y: number, x2: number): string =>
  line(x1, y, x2, y, { opacity: 0.12, width: 1 })

export const baseline = (x1: number, y1: number, x2: number, y2: number): string =>
  line(x1, y1, x2, y2, { opacity: 0.45, width: 1.5 })

export const widest = (texts: readonly string[], size: number, weight?: number): number =>
  Math.max(0, ...texts.map((t) => textWidth(t, size, weight)))
