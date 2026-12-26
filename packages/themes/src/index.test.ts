import { Theme } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import { builtInThemes } from './index.js'

const channel = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(Number.parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe.each(builtInThemes)('$name', (theme) => {
  it('is a valid theme', () => {
    expect(Theme.parse(theme)).toEqual(theme)
  })

  it('keeps muted text legible (WCAG AA) and tiles apart from the page', () => {
    const { background, surface, foreground } = theme.colors
    // --color-subtle: 76% ink. Used by sources, footers and captions.
    const mix = (i: number) =>
      Math.round(
        Number.parseInt(foreground!.slice(i, i + 2), 16) * 0.76 +
          Number.parseInt(background!.slice(i, i + 2), 16) * 0.24,
      )
        .toString(16)
        .padStart(2, '0')
    const subtle = `#${mix(1)}${mix(3)}${mix(5)}`
    expect(contrast(subtle, background!)).toBeGreaterThan(4.5)
    expect(contrast(subtle, surface!)).toBeGreaterThan(4.5)
    // Projectors crush the dark end, so dark tiles have to lift further.
    const dark = luminance(background!) < 0.18
    expect(contrast(surface!, background!)).toBeGreaterThan(dark ? 1.25 : 1.1)
  })

  it('keeps text legible (WCAG AA) on the page and on cards', () => {
    const { background, surface, foreground, primary } = theme.colors
    for (const paper of [background!, surface!]) {
      expect(contrast(foreground!, paper)).toBeGreaterThan(7)
      expect(contrast(primary, paper)).toBeGreaterThan(4.5)
    }
  })
})
