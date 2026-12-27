import {
  type ResolvedColors,
  type Rgb,
  contrast,
  luminance,
  mixRgb as mix,
  parseColor,
  resolveInks,
} from '@starside-io/verso-core'
import type { Tone } from '@starside-io/verso-schema'

// Marks are painted with theme CSS variables only. The resolved color values in
// the render context are used for one thing: deciding whether a label that sits
// on top of a mark needs the light or the dark ink of the theme.

export interface Paint {
  css: string
  /** Text color with the better contrast on top of `css`. */
  ink: string
  /** Fill of a forecast: the color of the mark, faded into the page. */
  faint: string
  /** Text color with the better contrast on `faint`. */
  faintInk: string
  /** The same pair for a forecast the author highlights. */
  marked: string
  markedInk: string
}

/** Share of the color left in the fill of a forecast. */
const FAINT = 0.34
/** The same when it is highlighted: lighter than a fact, and still the subject. */
const MARKED = 0.76

const BACKGROUND = 'var(--color-background)'
const FOREGROUND = 'var(--color-foreground)'
export const GAP = BACKGROUND

const fade = (css: string, share: number): string =>
  `color-mix(in oklab, ${css} ${share * 100}%, ${BACKGROUND})`

/** Hue in degrees and chroma from 0 to 1. */
const hue = ([r, g, b]: Rgb): { angle: number; chroma: number } => {
  const max = Math.max(r, g, b)
  const chroma = max - Math.min(r, g, b)
  if (chroma === 0) return { angle: 0, chroma }
  const sector =
    max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4
  return { angle: sector * 60, chroma }
}
const between = (angle: number, from: number, to: number): boolean =>
  from <= to ? angle >= from && angle <= to : angle >= from || angle <= to

type Role = 'primary' | 'secondary' | 'accent' | 'muted' | 'surface' | 'neutral'

// Composition charts read best in few hues, so tints of the two brand colors
// come before the accent. Comparison series need separable hues first.
const COMPARE: [Role, number][] = [
  ['primary', 100],
  ['secondary', 100],
  ['accent', 100],
  ['primary', 45],
  ['secondary', 45],
  ['neutral', 32],
  ['accent', 50],
]
const COMPOSE: [Role, number][] = [
  ['primary', 100],
  ['secondary', 100],
  ['primary', 45],
  ['secondary', 40],
  ['neutral', 20],
  ['accent', 100],
  ['accent', 50],
]
const NEUTRALS = [30, 21, 38, 25, 34, 17]

export interface Palette {
  tone: (tone: Tone) => Paint
  neutral: (index?: number) => Paint
  /** Steps of a bridge: one hue, full for a rise and light for a fall, so neither looks bad. */
  rise: () => Paint
  fall: () => Paint
  /** A step the author calls unfavorable. */
  bad: () => Paint
  /** An intermediate total of a bridge. */
  subtotal: () => Paint
  compare: (index: number) => Paint
  compose: (index: number) => Paint
}

export const makePalette = (colors: ResolvedColors, opts: { strokes?: boolean } = {}): Palette => {
  const inks = resolveInks(colors)
  const bg = parseColor(inks.background) ?? [1, 1, 1]
  const fg = parseColor(inks.foreground) ?? [0.11, 0.11, 0.11]
  // Greys sink into dark backgrounds, and thin lines need more ink than fills.
  const boost = (luminance(bg) < luminance(fg) ? 9 : 0) + (opts.strokes ? 12 : 0)
  const secondary = parseColor(colors.secondary)
  const rgb: Record<Role, Rgb | undefined> = {
    primary: parseColor(colors.primary),
    secondary,
    accent: parseColor(colors.accent) ?? secondary,
    muted: parseColor(colors.muted) ?? (secondary && mix(secondary, bg, 0.5)),
    surface: parseColor(colors.surface) ?? bg,
    neutral: fg,
  }
  const paint = (role: Role, share: number): Paint =>
    blend(
      role === 'neutral' ? FOREGROUND : `var(--color-${role})`,
      rgb[role],
      share,
      role === 'neutral',
    )
  const blend = (source: string, base: Rgb | undefined, share: number, neutral = false): Paint => {
    const css = share === 100 ? source : `color-mix(in oklab, ${source} ${share}%, ${BACKGROUND})`
    const fills = { faint: fade(css, FAINT), marked: fade(css, MARKED) }
    if (!base) {
      const ink = share >= 60 ? BACKGROUND : FOREGROUND
      return { css, ink, ...fills, faintInk: FOREGROUND, markedInk: ink }
    }
    const actual = mix(base, bg, share / 100)
    const better = (fill: Rgb) =>
      contrast(fill, bg) >= contrast(fill, fg) ? BACKGROUND : FOREGROUND
    // Bold labels are large text: prefer the background ink until it drops
    // below 3:1, it looks calmer inside a saturated mark.
    const onBg = contrast(actual, bg)
    return {
      css,
      ink: (!neutral && onBg >= 3) || onBg >= contrast(actual, fg) ? BACKGROUND : FOREGROUND,
      ...fills,
      faintInk: better(mix(actual, bg, FAINT)),
      markedInk: better(mix(actual, bg, MARKED)),
    }
  }
  const at = (list: [Role, number][], i: number): Paint => {
    const [role, share] = list[i % list.length] as [Role, number]
    return paint(role, share)
  }
  const dark = luminance(bg) < luminance(fg)
  // Bad news is red: the red of the theme when its accent is one, else a muted
  // salmon. A theme that is red itself paints its totals so, and gets a grey.
  const brand = rgb.primary ? hue(rgb.primary) : undefined
  const accent = rgb.accent ? hue(rgb.accent) : undefined
  const isRed = (h: typeof brand, to: number) =>
    h !== undefined && h.chroma > 0.24 && between(h.angle, 320, to)
  const salmon = dark ? [218, 120, 104] : [201, 104, 88]
  const bad = (share: number): Paint => {
    if (isRed(brand, 40)) return paint('neutral', Math.min(100, share * 0.42 + boost))
    if (isRed(accent, 20)) return paint('accent', share)
    return blend(`rgb(${salmon.join(' ')})`, salmon.map((v) => v / 255) as Rgb, share)
  }
  return {
    rise: () => paint('secondary', dark ? 70 : 100),
    fall: () => paint('secondary', dark ? 34 : 45),
    bad: () => bad(dark ? 72 : 100),
    subtotal: () => paint('primary', 62),
    tone: (t) => paint(t, 100),
    neutral: (i = 0) => paint('neutral', (NEUTRALS[i % NEUTRALS.length] as number) + boost),
    compare: (i) => at(COMPARE, i),
    compose: (i) => at(COMPOSE, i),
  }
}
