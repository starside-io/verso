import { type RawHtml, html, raw } from './html.js'
import { inline, inlineToPlainText } from './inline.js'

// "$22M a year", "37%", "-EUR 140M", "4 of 6", "10.8K/h", "8 months".
const MAX_LENGTH = 16
const WITH_UNIT = /^([^\s\d]{0,4}\d\S*)\s(\D+)$/
const UNIT_SIZE = 0.5

/** A short text built around a number, which layouts may set at poster size. */
export const isFigure = (text: string | undefined): boolean => {
  const plain = inlineToPlainText(text)
  return plain.length <= MAX_LENGTH && /\d/.test(plain)
}

const parts = (text: string): { value: string; unit: string } => {
  // Anything the author formatted by hand is left as it is.
  const match = /[*_~=`[\\{]/.test(text) ? null : WITH_UNIT.exec(text.trim())
  return { value: match?.[1] ?? text, unit: match?.[2] ?? '' }
}

/**
 * Width of a figure in characters, with its unit counted at the size it is
 * set in. Layouts divide the space they have by it to size the figure.
 */
export const figureChars = (text: string | undefined): number => {
  const { value, unit } = parts(text ?? '')
  const units = unit ? (unit.length + 1) * UNIT_SIZE : 0
  return Math.max(1, Math.round((inlineToPlainText(value).length + units) * 10) / 10)
}

/** A figure with its trailing word marked up, so that "8 months" can read as 8. */
export const figure = (text: string): RawHtml => {
  const { value, unit } = parts(text)
  if (!unit || !isFigure(text)) return inline(text)
  return html`${inline(value)}<span class="verso-unit">${raw('&nbsp;')}${inline(unit)}</span>`
}
