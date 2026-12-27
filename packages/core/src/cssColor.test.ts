import { describe, expect, it } from 'vitest'
import { safeCssColor } from './cssColor.js'
import { fontFaceCss } from './themeTokens.js'

describe('safeCssColor', () => {
  it.each([
    '#0af',
    'rebeccapurple',
    'rgb(1 2 3 / 50%)',
    'color-mix(in srgb, var(--color-primary) 12%, transparent)',
    'linear-gradient(90deg, #fff, hsl(1, 2%, 3%))',
  ])('keeps %s', (color) => expect(safeCssColor(color)).toBe(color))

  it.each([
    'red;position:fixed',
    'red">',
    'url(https://x.io/a)',
    'image-set(x)',
    'rgb(1',
    'red)',
    'r\\65 d',
    '/* x */ red',
    '{{v}}',
  ])('refuses %s', (color) => expect(safeCssColor(color)).toBeUndefined())
})

it('keeps the address of a font inside its string', () => {
  for (const end of ['\n', '\r', '\f']) {
    const css = fontFaceCss([{ family: `a${end}`, src: `x${end});} body{gap:0} a{` }])
    expect(css).not.toMatch(/url\("[^"]*[\r\f\n]/)
    expect(css).not.toMatch(/font-family: "[^"]*[\r\f\n]/)
  }
})
