// Color math for the few decisions CSS cannot make by itself: which ink to put
// on a filled shape, and whether a brand color is legible as text. Works on hex
// and rgb() values. Anything else (named colors, color-mix) is left alone.

export type Rgb = [number, number, number]

export const parseColor = (value: string | undefined): Rgb | undefined => {
  const v = value?.trim().toLowerCase()
  if (!v) return undefined
  if (v === 'white') return [1, 1, 1]
  if (v === 'black') return [0, 0, 0]
  const hex = /^#([0-9a-f]{3,8})$/.exec(v)?.[1]
  if (hex) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex
    return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16) / 255) as Rgb
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v)
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255]
  return undefined
}

export const mixRgb = (a: Rgb, b: Rgb, share: number): Rgb =>
  a.map((c, i) => c * share + b[i]! * (1 - share)) as Rgb

const toHex = (c: Rgb): string =>
  `#${c
    .map((v) =>
      Math.round(Math.max(0, Math.min(1, v)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

export const luminance = (c: Rgb): number => {
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1 to 21. */
export const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const DARK_INK = '#1a1f2b'
const LIGHT_INK = '#f5f6f8'

/** Body ink for a background when the theme does not name one. */
export const inkOn = (background: string | undefined): string => {
  const bg = parseColor(background)
  if (!bg) return DARK_INK
  return contrast(parseColor(DARK_INK)!, bg) >= contrast(parseColor(LIGHT_INK)!, bg)
    ? DARK_INK
    : LIGHT_INK
}

/** Text color for a filled shape: white while it stays legible, else dark ink. */
export const inkOnFill = (fill: string | undefined): string => {
  const c = parseColor(fill)
  if (!c) return '#ffffff'
  const white = contrast([1, 1, 1], c)
  return white >= 4.5 || white >= contrast(parseColor(DARK_INK)!, c) ? '#ffffff' : DARK_INK
}

/**
 * `color` pulled towards `ink` just far enough to reach `ratio` against
 * `background`. Returned unchanged when it already does, or cannot be parsed.
 */
export const legible = (color: string, background: string, ink: string, ratio = 4.5): string => {
  const [c, bg, fg] = [parseColor(color), parseColor(background), parseColor(ink)]
  if (!c || !bg || !fg) return color
  for (let share = 1; share > 0; share -= 0.05) {
    const candidate = share === 1 ? c : mixRgb(c, fg, share)
    if (contrast(candidate, bg) >= ratio) return share === 1 ? color : toHex(candidate)
  }
  return ink
}
