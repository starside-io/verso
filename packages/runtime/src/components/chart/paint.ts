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
}

const BACKGROUND = 'var(--color-background)'
const FOREGROUND = 'var(--color-foreground)'
export const GAP = BACKGROUND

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
  /** A tone faded into the page, for marks outside a highlight. */
  dimmed: (tone: Tone) => Paint
  neutral: (index?: number) => Paint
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
  const paint = (role: Role, share: number): Paint => {
    const source = role === 'neutral' ? FOREGROUND : `var(--color-${role})`
    const css = share === 100 ? source : `color-mix(in oklab, ${source} ${share}%, ${BACKGROUND})`
    const base = rgb[role]
    if (!base) return { css, ink: share >= 60 ? BACKGROUND : FOREGROUND }
    const actual = mix(base, bg, share / 100)
    // Bold labels are large text: prefer the background ink until it drops
    // below 3:1, it looks calmer inside a saturated mark.
    const onBg = contrast(actual, bg)
    return {
      css,
      ink:
        (role !== 'neutral' && onBg >= 3) || onBg >= contrast(actual, fg) ? BACKGROUND : FOREGROUND,
    }
  }
  const at = (list: [Role, number][], i: number): Paint => {
    const [role, share] = list[i % list.length] as [Role, number]
    return paint(role, share)
  }
  return {
    tone: (t) => paint(t, 100),
    dimmed: (t) => paint(t, luminance(bg) < luminance(fg) ? 52 : 42),
    neutral: (i = 0) => paint('neutral', (NEUTRALS[i % NEUTRALS.length] as number) + boost),
    compare: (i) => at(COMPARE, i),
    compose: (i) => at(COMPOSE, i),
  }
}
