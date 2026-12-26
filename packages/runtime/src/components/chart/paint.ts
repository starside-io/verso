import type { ResolvedColors } from '@starside-io/verso-core'
import type { Tone } from '@starside-io/verso-schema'

// Marks are painted with theme CSS variables only. The resolved color values in
// the render context are used for one thing: deciding whether a label that sits
// on top of a mark needs the light or the dark ink of the theme.

export interface Paint {
  css: string
  /** Text color with the better contrast on top of `css`. */
  ink: string
}

const BACKGROUND = 'var(--color-background, var(--color-classic))'
const FOREGROUND = 'var(--color-foreground, #1c1c1c)'
export const GAP = BACKGROUND

type Rgb = [number, number, number]

const parseColor = (value: string | undefined): Rgb | undefined => {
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

const mix = (a: Rgb, b: Rgb, share: number): Rgb =>
  a.map((c, i) => c * share + b[i]! * (1 - share)) as Rgb

const luminance = (c: Rgb): number => {
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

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
const NEUTRALS = [26, 18, 34, 22, 30, 14]

export interface Palette {
  tone: (tone: Tone) => Paint
  neutral: (index?: number) => Paint
  compare: (index: number) => Paint
  compose: (index: number) => Paint
}

export const makePalette = (colors: ResolvedColors, opts: { strokes?: boolean } = {}): Palette => {
  const bg = parseColor(colors.background ?? colors.classic) ?? [1, 1, 1]
  const fg = parseColor(colors.foreground ?? '#1c1c1c') ?? [0.11, 0.11, 0.11]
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
    return { css, ink: onBg >= 3 || onBg >= contrast(actual, fg) ? BACKGROUND : FOREGROUND }
  }
  const at = (list: [Role, number][], i: number): Paint => {
    const [role, share] = list[i % list.length] as [Role, number]
    return paint(role, share)
  }
  return {
    tone: (t) => paint(t, 100),
    neutral: (i = 0) => paint('neutral', (NEUTRALS[i % NEUTRALS.length] as number) + boost),
    compare: (i) => at(COMPARE, i),
    compose: (i) => at(COMPOSE, i),
  }
}
