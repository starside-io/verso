import { builtInLayouts } from '@starside-io/verso-layouts'
import { buildRegistry, renderDeck, unreadableFile } from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import { Manifest } from '@starside-io/verso-schema'
import { builtInThemes } from '@starside-io/verso-themes'
import { expect, it, vi } from 'vitest'
import { isolateBrokenSlides } from './problem-panel.js'

it('draws the errors of a broken slide in its place and leaves the rest alone', () => {
  const manifest = Manifest.parse({
    title: 'T',
    slide_order: ['ok', 'syntax', 'shape', 'slots', 'crash'],
  })
  const text = { type: 'text', text: 'Hello' }
  const files = {
    ok: { id: 'ok', layout: 'content', slots: { body: [text] } },
    syntax: unreadableFile('Unexpected end of input'),
    shape: { id: 'shape', title: 'Kept title', layout: 7 },
    slots: { id: 'slots', layout: 'two-col', slots: { left: [text] } },
    crash: { id: 'crash', layout: 'content', slots: { body: [{ type: 'bullets' }] } },
  }
  const base = buildRegistry({
    builtIn: { themes: builtInThemes, layouts: builtInLayouts, components: builtInComponents },
  })
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { slides, registry } = isolateBrokenSlides(manifest, files, base)
  const deck = renderDeck({ manifest, slides, registry, pathId: 'full' })
  logged.mockRestore()

  const [ok, syntax, shape, slots, crash] = deck.slides.map((s) => s.html)
  expect(ok).toContain('Hello')
  expect(ok).not.toContain('verso-problem')
  expect(syntax).toContain('Unexpected end of input')
  expect(shape).toContain('layout expected string, got number')
  expect(deck.slides[2]?.slide.title).toBe('Kept title')
  expect(slots).toContain('needs at least 1')
  expect(slots).toContain('Add to slots.right')
  expect(crash).toContain('Drawing the slide failed')
})
