import type {
  ContentBlock,
  Manifest,
  Slide,
  StyleOverrides,
  Theme,
} from '@starside-io/verso-schema'
import { inkOn, inkOnFill, legible, luminance, parseColor } from './color.js'
import { safeCssColor } from './cssColor.js'

export interface ResolvedColors {
  primary: string
  secondary: string
  classic: string
  accent?: string
  surface?: string
  muted?: string
  background?: string
  foreground?: string
}

const merge = (base: ResolvedColors, layer: StyleOverrides | undefined): ResolvedColors => {
  if (!layer) return base
  return {
    primary: safeCssColor(layer.primary) ?? base.primary,
    secondary: safeCssColor(layer.secondary) ?? base.secondary,
    classic: safeCssColor(layer.classic) ?? base.classic,
    accent: safeCssColor(layer.accent) ?? base.accent,
    surface: safeCssColor(layer.surface) ?? base.surface,
    muted: safeCssColor(layer.muted) ?? base.muted,
    background: safeCssColor(layer.background) ?? base.background,
    foreground: safeCssColor(layer.foreground) ?? base.foreground,
  }
}

export const themeToColors = (theme: Theme): ResolvedColors => ({
  primary: safeCssColor(theme.colors.primary) ?? 'currentcolor',
  secondary: safeCssColor(theme.colors.secondary) ?? 'currentcolor',
  classic: safeCssColor(theme.colors.classic) ?? 'currentcolor',
  accent: safeCssColor(theme.colors.accent),
  surface: safeCssColor(theme.colors.surface),
  muted: safeCssColor(theme.colors.muted),
  background: safeCssColor(theme.colors.background),
  foreground: safeCssColor(theme.colors.foreground),
})

export const resolveDeckColors = (theme: Theme, manifest: Manifest): ResolvedColors =>
  merge(themeToColors(theme), manifest.style_overrides)

export const resolveSlideColors = (
  theme: Theme,
  manifest: Manifest,
  slide: Slide,
): ResolvedColors => merge(resolveDeckColors(theme, manifest), slide.style_overrides)

export const resolveBlockColors = (
  theme: Theme,
  manifest: Manifest,
  slide: Slide,
  block: ContentBlock,
): ResolvedColors =>
  merge(
    resolveSlideColors(theme, manifest, slide),
    block.style_overrides as StyleOverrides | undefined,
  )

/** Page color and body ink with every fallback applied. */
export const resolveInks = (c: ResolvedColors): { background: string; foreground: string } => {
  const background = c.background ?? c.classic
  return { background, foreground: c.foreground ?? inkOn(background) }
}

/**
 * Every color variable layouts and blocks may read. All of them are always
 * present, whatever subset of roles the theme declares.
 */
export const colorsToCssVars = (c: ResolvedColors): Record<string, string> => {
  const { background, foreground } = resolveInks(c)
  const accent = c.accent ?? c.secondary
  const bg = parseColor(background)
  const isDark = bg !== undefined && luminance(bg) < 0.18
  // The filled treatment for covers and bands. A saturated brand color flooding
  // a whole dark slide is harsh, so dark themes use a lifted page color.
  const emphasis = isDark
    ? (c.surface ?? `color-mix(in srgb, ${c.primary} 16%, ${background})`)
    : c.primary
  const primaryText = legible(c.primary, background, foreground)
  return {
    '--color-primary': c.primary,
    '--color-secondary': c.secondary,
    '--color-classic': c.classic,
    '--color-accent': accent,
    '--color-surface': c.surface ?? `color-mix(in srgb, ${c.primary} 6%, ${background})`,
    '--color-muted': c.muted ?? `color-mix(in srgb, ${c.secondary} 50%, ${background})`,
    '--color-background': background,
    '--color-foreground': foreground,
    '--color-subtle': `color-mix(in srgb, ${foreground} 76%, ${background})`,
    '--color-rule': `color-mix(in srgb, ${foreground} 20%, ${background})`,
    '--color-primary-text': primaryText,
    // Titles and headings. On a dark page a bright brand color on every title
    // leaves nothing to emphasize with, so there they take the body ink and
    // primary is kept for figures, highlights and rules.
    '--color-title': isDark ? foreground : primaryText,
    '--color-secondary-text': legible(c.secondary, background, foreground),
    '--color-accent-text': legible(accent, background, foreground),
    '--color-on-primary': inkOnFill(c.primary),
    '--color-on-secondary': inkOnFill(c.secondary),
    '--color-on-accent': inkOnFill(accent),
    // How much of a tone a tinted card takes. Dark pages swallow a light wash.
    '--tint': isDark ? '18%' : '9%',
    '--color-emphasis': emphasis,
    '--color-on-emphasis': isDark ? foreground : inkOnFill(c.primary),
  }
}
