// CSS lengths that arrive as free-form strings (table column widths, svg
// block sizes). A bare number means pixels. Anything else is ignored.
const LENGTH = /^\d+(\.\d+)?(px|%|rem|em|ch|vw|vh|cqw|cqh)?$/

export const cssLength = (value: unknown): string | null => {
  const v = String(value ?? '').trim()
  const m = LENGTH.exec(v)
  if (!m) return null
  return m[2] ? v : `${v}px`
}
