import { escapeHtml } from '../../html.js'
import { textWidth } from './text.js'

// Type sizes in viewBox units. Chart variants are drawn at 640, 1000 and 1600
// units wide and shown at roughly that many pixels, so units are near px.
export const FONT = { value: 23, total: 24, category: 21, axis: 19, note: 21, min: 17 } as const
export const LINE = 1.18

export const n = (v: number): string => String(Math.round(v * 10) / 10)

export interface TextStyle {
  size: number
  weight?: number
  anchor?: 'start' | 'middle' | 'end'
  fill?: string
  opacity?: number
}

/** One line of text. `y` is the vertical centre, not the baseline. */
export const label = (x: number, y: number, text: string, s: TextStyle): string => {
  const attrs = [
    `x="${n(x)}"`,
    `y="${n(y + s.size * 0.355)}"`,
    `font-size="${n(s.size)}"`,
    s.weight ? `font-weight="${s.weight}"` : '',
    s.anchor && s.anchor !== 'start' ? `text-anchor="${s.anchor}"` : '',
    `fill="${s.fill ?? 'currentColor'}"`,
    s.opacity ? `fill-opacity="${s.opacity}"` : '',
  ]
  return `<text ${attrs.filter(Boolean).join(' ')}>${escapeHtml(text)}</text>`
}

/** Several lines, vertically centred on `y`. */
export const lines = (x: number, y: number, rows: readonly string[], s: TextStyle): string => {
  const step = s.size * LINE
  const top = y - ((rows.length - 1) * step) / 2
  return rows.map((r, i) => label(x, top + i * step, r, s)).join('')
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
  { opacity = 1, width = 1.5, stroke = 'currentColor' } = {},
): string =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="${width}"/>`

export const gridline = (x1: number, y: number, x2: number): string =>
  line(x1, y, x2, y, { opacity: 0.12, width: 1 })

export const baseline = (x1: number, y1: number, x2: number, y2: number): string =>
  line(x1, y1, x2, y2, { opacity: 0.45, width: 1.5 })

export const widest = (texts: readonly string[], size: number, weight?: number): number =>
  Math.max(0, ...texts.map((t) => textWidth(t, size, weight)))
