import { colorsToCssVars, themeToCssVars } from '@starside-io/verso-core'
import type { ResolvedColors } from '@starside-io/verso-core'
import type { Theme } from '@starside-io/verso-schema'

/** Declarations for a style attribute. Not escaped: `html` does that. */
export const cssVarString = (vars: Record<string, string>): string =>
  Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')

/** Everything a theme contributes: colors, fonts, type scale, radius. */
export const themeVarString = (theme: Theme, colors: ResolvedColors): string =>
  cssVarString({ ...colorsToCssVars(colors), ...themeToCssVars(theme) })
