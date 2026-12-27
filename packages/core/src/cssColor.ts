// Colors come from deck and theme files and end up inside style attributes, so
// they are held to an alphabet that cannot start a second declaration, load a
// file or leave the attribute.

const ALPHABET = /^[\w\s#%.,/()+-]*$/
const FUNCTIONS =
  /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|var|calc|min|max|clamp|(?:repeating-)?(?:linear|radial|conic)-gradient)?$/i

/** The value when it is safe to place in CSS as it is, otherwise undefined. */
export const safeCssColor = (value: string | undefined): string | undefined => {
  if (typeof value !== 'string' || !ALPHABET.test(value)) return undefined
  let depth = 0
  for (const m of value.matchAll(/([\w-]*)\(|\)/g)) {
    if (m[0] === ')') depth--
    else if (FUNCTIONS.test(m[1] as string)) depth++
    else return undefined
    if (depth < 0) return undefined
  }
  return depth === 0 ? value : undefined
}
