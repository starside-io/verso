import type { MatrixItem } from '@starside-io/verso-schema'
import { formatRows, parseRows } from './tableText'

// Text form of matrix items for the inspector, one per line:
// "Close four sites | 0.3 | 0.9 | highlight".

export const formatItems = (items: MatrixItem[]): string =>
  formatRows(
    items.map((i) => [i.label, String(i.x), String(i.y), ...(i.highlight ? ['highlight'] : [])]),
  )

/** 0 to 1. Anything that is no number yet lands in the middle. */
const share = (cell: string | undefined): number => {
  const v = Number.parseFloat(cell ?? '')
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5
}

export const parseItems = (text: string): MatrixItem[] =>
  parseRows(text).map(([label, x, y, highlight]) => ({
    label: label ?? '',
    x: share(x),
    y: share(y),
    ...(highlight ? { highlight: true } : {}),
  }))

/** "1.5" is a number of columns, everything else the label of one. */
export const parsePosition = (text: string, columns: string[]): string | number => {
  const t = text.trim()
  return t !== '' && !columns.includes(t) && Number.isFinite(Number(t)) ? Number(t) : t
}
