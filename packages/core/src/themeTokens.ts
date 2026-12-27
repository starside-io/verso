import type { Theme, ThemeFont } from '@starside-io/verso-schema'

// Bundled with @starside-io/verso-layouts, so it renders the same everywhere.
const DEFAULT_SANS = 'Inter'
const SANS_FALLBACK = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
const DEFAULT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

// Values land in a style attribute and in <style>; drop what could end either.
const cssSafe = (value: string): string => value.replace(/[;{}<>\\]/g, '').trim()

// "IBM Plex Sans" needs quotes, "Georgia, serif" is already a list.
const family = (value: string): string => {
  const v = cssSafe(value)
  return /[,'"]/.test(v) || /^[\w-]+$/.test(v) ? v : `'${v}'`
}

/** CSS variables for the non-color part of a theme. */
export const themeToCssVars = (theme: Theme): Record<string, string> => {
  const t = theme.typography ?? {}
  const body = `${family(t.body || DEFAULT_SANS)}, ${SANS_FALLBACK}`
  const vars: Record<string, string> = {
    '--font-body': body,
    '--font-heading': t.heading ? `${family(t.heading)}, ${SANS_FALLBACK}` : body,
    '--font-mono': t.mono ? `${family(t.mono)}, ${DEFAULT_MONO}` : DEFAULT_MONO,
  }
  if (t.heading_weight !== undefined) vars['--fw-heading'] = String(t.heading_weight)
  if (t.scale !== undefined) vars['--type-scale'] = String(t.scale)
  if (theme.radius !== undefined) vars['--radius'] = `${theme.radius}px`
  return vars
}

const FORMATS: Record<string, string> = {
  woff2: 'woff2',
  woff: 'woff',
  ttf: 'truetype',
  otf: 'opentype',
}

/**
 * `@font-face` rules for the fonts a theme ships. `resolveSrc` rewrites each
 * source, which is how exports embed project files as data URLs.
 */
export const fontFaceCss = (
  fonts: readonly ThemeFont[] | undefined,
  resolveSrc: (src: string) => string = (src) => src,
): string =>
  (fonts ?? [])
    .map((f) => {
      const url = resolveSrc(f.src).replace(/["\\\n\r\f<>]/g, encodeURIComponent)
      const format = FORMATS[/\.(\w+)(?:[?#].*)?$/.exec(f.src)?.[1]?.toLowerCase() ?? '']
      const name = f.family.replace(/["\\\n\r\f;{}<>]/g, '')
      return [
        '@font-face {',
        `  font-family: "${name}";`,
        `  src: url("${url}")${format ? ` format("${format}")` : ''};`,
        `  font-weight: ${cssSafe(String(f.weight ?? 400))};`,
        `  font-style: ${f.style ?? 'normal'};`,
        '  font-display: block;',
        '}',
      ].join('\n')
    })
    .join('\n')
