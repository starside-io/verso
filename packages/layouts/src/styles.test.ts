import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCss } from '../scripts/build-css.js'
import { builtInLayouts } from './index.js'

const css = buildCss()

describe('stylesheet', () => {
  it('has a layout.css for every layout', () => {
    for (const { name } of builtInLayouts)
      expect(css).toContain(`--- layouts/${name}/layout.css ---`)
  })

  it('declares the layer order first and keeps every rule in a layer', () => {
    const order = /@layer ([^;{]+);/.exec(css)![1]!.split(', ')
    expect(order).toEqual(
      ['tokens', 'base', 'blocks', 'layouts', 'chrome', 'transitions', 'print'].map(
        (l) => `verso.${l}`,
      ),
    )
    // Outside the layer blocks only the bundled @font-face rules remain.
    const unlayered = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^@layer verso\.\w+ \{[\s\S]*?^\}/gm, '')
    expect(unlayered.replace(/@layer [^;{]+;|@font-face \{[^}]*\}/g, '').trim()).toBe('')
  })

  it('sizes nothing by the window: slides are laid out on a fixed canvas', () => {
    const slides = css.slice(0, css.indexOf('--- css/present.css ---'))
    const body = slides.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\.verso-(root|empty)[^}]*\}/g, '')
    expect(body).not.toMatch(/\d(vw|vh|rem)\b/)
  })

  it('ships the font license', () => {
    const license = readFileSync(new URL('./fonts/LICENSE-Inter.txt', import.meta.url), 'utf-8')
    expect(license).toContain('SIL OPEN FONT LICENSE')
  })
})
