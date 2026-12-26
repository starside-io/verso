import { Theme } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { colorsToCssVars, contrast, fontFaceCss, parseColor, themeToCssVars } from './index.js'

const base = { primary: '#1A3C6E', secondary: '#4A90D9', classic: '#F4F4F4' }

const ratio = (a: string, b: string): number => contrast(parseColor(a)!, parseColor(b)!)

describe('colorsToCssVars', () => {
  it('defines every variable for a theme that only names the three required roles', () => {
    const vars = colorsToCssVars(base)
    expect(Object.values(vars).every((v) => typeof v === 'string' && v.length > 0)).toBe(true)
    expect(vars['--color-background']).toBe('#F4F4F4')
    expect(ratio(vars['--color-foreground']!, '#F4F4F4')).toBeGreaterThan(7)
  })

  it('picks light ink when only the background is dark', () => {
    const vars = colorsToCssVars({ ...base, background: '#101418' })
    expect(ratio(vars['--color-foreground']!, '#101418')).toBeGreaterThan(7)
  })

  it('makes brand colors legible as text without changing the brand color itself', () => {
    const vars = colorsToCssVars({ ...base, secondary: '#F2C94C' })
    expect(vars['--color-secondary']).toBe('#F2C94C')
    expect(ratio(vars['--color-secondary-text']!, '#F4F4F4')).toBeGreaterThanOrEqual(4.5)
    expect(vars['--color-primary-text']).toBe('#1A3C6E')
  })

  it('floods with the brand color on light themes and the surface on dark ones', () => {
    expect(colorsToCssVars(base)['--color-emphasis']).toBe('#1A3C6E')
    const dark = { ...base, background: '#0B0E1F', surface: '#161B33' }
    expect(colorsToCssVars(dark)['--color-emphasis']).toBe('#161B33')
  })

  it('sets titles in the brand color on light pages and in the body ink on dark ones', () => {
    expect(colorsToCssVars(base)['--color-title']).toBe('#1A3C6E')
    const dark = colorsToCssVars({ ...base, background: '#0B0E1F', foreground: '#E8F4FF' })
    expect(dark['--color-title']).toBe('#E8F4FF')
  })
})

describe('themeToCssVars', () => {
  it('falls back to the bundled typeface', () => {
    const vars = themeToCssVars(Theme.parse({ name: 't', colors: base }))
    expect(vars['--font-body']).toMatch(/^Inter, /)
    expect(vars['--font-heading']).toBe(vars['--font-body'])
    expect(vars).not.toHaveProperty('--radius')
  })

  it('emits typography and radius, and keeps values inside their declaration', () => {
    const vars = themeToCssVars(
      Theme.parse({
        name: 't',
        colors: base,
        radius: 0,
        typography: {
          heading: 'IBM Plex Sans',
          body: 'Georgia, serif',
          mono: 'x;} body{display:none',
          heading_weight: 700,
          scale: 1.05,
        },
      }),
    )
    expect(vars['--font-heading']).toMatch(/^'IBM Plex Sans', /)
    expect(vars['--font-body']).toMatch(/^Georgia, serif, /)
    expect(vars['--font-mono']).not.toMatch(/[;{}]/)
    expect(vars).toMatchObject({ '--fw-heading': '700', '--type-scale': '1.05', '--radius': '0px' })
  })
})

describe('fontFaceCss', () => {
  it('writes one rule per font and lets the caller rewrite sources', () => {
    const css = fontFaceCss(
      [
        { family: 'Brand', src: 'assets/brand.woff2', weight: '100 900' },
        { family: 'Brand', src: 'https://x.test/i.ttf', style: 'italic' },
      ],
      (src) => (src.startsWith('assets/') ? `/embedded/${src}` : src),
    )
    expect(css.match(/@font-face/g)).toHaveLength(2)
    expect(css).toContain('src: url("/embedded/assets/brand.woff2") format("woff2");')
    expect(css).toContain('font-weight: 100 900;')
    expect(css).toContain('src: url("https://x.test/i.ttf") format("truetype");')
    expect(css).toContain('font-style: italic;')
  })

  it('does not let a source or family end the style element', () => {
    const css = fontFaceCss([{ family: 'a"</style>', src: 'x"</style>.woff2' }])
    expect(css).not.toContain('</style>')
    expect(fontFaceCss(undefined)).toBe('')
  })
})
