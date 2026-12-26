import { layoutCatalog } from '@starside-io/verso-layouts'
import { parseSlideFiles } from '@starside-io/verso-runtime'
import { Footer, Manifest, Slide, Theme, ThemeTypography } from '@starside-io/verso-schema'
import { describe, expect, it } from 'vitest'
import {
  DECK_FIELDS,
  FOOTER_FIELDS,
  SLIDE_FIELDS,
  SLIDE_MORE_FIELDS,
  THEME_FIELDS,
  cleanFooter,
  getField,
  isOn,
  setField,
} from './fields'
import { collectIssues, groupIssues, issueTarget, shortMessage } from './issues'
import { SKETCH_HEIGHT, SKETCH_WIDTH, sketchLayout } from './layoutSketch'
import { searchLayouts } from './layouts'
import { mergeOverflows } from './overflow'

describe('issues', () => {
  const slide = (raw: object) => Slide.parse({ layout: 'two-col', ...raw })
  const manifest = Manifest.parse({ title: 'T', slide_order: ['b', 'a', 'broken'] })
  const slides = new Map([
    ['a', slide({ id: 'a', layout: 'mine', content: [{ type: 'text', text: 'x' }] })],
    [
      'b',
      slide({
        id: 'b',
        path_include: ['nope'],
        slots: { left: [{ type: 'text', text: 'x' }] },
      }),
    ],
  ])
  const { unreadable } = parseSlideFiles({ broken: { title: 'no id' } })
  const issues = collectIssues({ manifest, slides, loadErrors: unreadable })

  it('reports custom layouts as warnings and unreadable files once', () => {
    expect(issues.map((i) => [i.slideId, i.code, i.severity])).toEqual([
      ['broken', 'slide-schema', 'error'],
      ['a', 'unknown-layout', 'warning'],
      ['b', 'slot-too-few-blocks', 'error'],
      ['b', 'unknown-path', 'warning'],
    ])
  })

  it('groups by slide in deck order', () => {
    expect(groupIssues(issues, manifest).map((g) => [g.slideId, g.issues.length])).toEqual([
      ['b', 2],
      ['a', 1],
      ['broken', 1],
    ])
  })

  it('maps an issue path to what to select', () => {
    expect(issueTarget({ path: 'left:0.1' })).toEqual({ kind: 'block', path: ['left', 0, 1] })
    expect(issueTarget({ path: '2.0' })).toEqual({ kind: 'block', path: [2, 0] })
    expect(issueTarget({ path: 'slots.left' })).toEqual({ kind: 'slot', name: 'left' })
    expect(issueTarget({ path: 'content' })).toEqual({ kind: 'content' })
    expect(issueTarget({ path: 'layout' })).toEqual({ kind: 'layout' })
    expect(issueTarget({ path: 'path_include' })).toEqual({ kind: 'slide' })
    expect(issueTarget({})).toEqual({ kind: 'slide' })
  })

  it('shortens messages that repeat the slide name', () => {
    expect(shortMessage(issues[2]!)).toBe('Has 0 blocks in slot "right" but needs at least 1.')
  })
})

describe('layout picker data', () => {
  it('hides aliases and finds layouts by name first, then by use', () => {
    const names = (q?: string) => searchLayouts(q).flatMap((g) => g.layouts.map((l) => l.name))
    expect(names()).toHaveLength(layoutCatalog.filter((l) => !l.aliasOf).length)
    expect(names('swot')).toEqual(['swot'])
    expect(names('two col')).toContain('two-col')
    expect(names('milestones')).toContain('timeline')
    expect(names('zzz')).toEqual([])
  })

  it('draws every layout inside the frame, with a picture for image slots', () => {
    for (const layout of layoutCatalog) {
      const zones = sketchLayout(layout)
      expect(zones.length, layout.name).toBeGreaterThan(0)
      for (const z of zones) {
        expect(z.x, layout.name).toBeGreaterThanOrEqual(0)
        expect(z.y, layout.name).toBeGreaterThanOrEqual(0)
        expect(z.x + z.w, layout.name).toBeLessThanOrEqual(SKETCH_WIDTH + 0.01)
        expect(z.y + z.h, layout.name).toBeLessThanOrEqual(SKETCH_HEIGHT + 0.01)
      }
    }
  })

  it('falls back to slot definitions for a layout without an arrangement', () => {
    const zones = sketchLayout({
      name: 'custom',
      usesTitle: true,
      slots: [
        { name: 'photo', description: '', accepts: ['image'] },
        { name: 'copy', description: '' },
      ],
    })
    expect(zones.map((z) => z.kind)).toEqual(['title', 'image', 'text'])
  })
})

describe('fields', () => {
  it('only lists fields the schemas have', () => {
    for (const f of [...SLIDE_FIELDS, ...SLIDE_MORE_FIELDS]) {
      expect(Object.keys(Slide.shape)).toContain(f.path[0])
    }
    for (const f of [...DECK_FIELDS, ...FOOTER_FIELDS]) {
      expect(Object.keys(Manifest.shape)).toContain(f.path[0])
    }
    for (const f of FOOTER_FIELDS) expect(Object.keys(Footer.shape)).toContain(f.path[1])
    for (const f of THEME_FIELDS) {
      const inTheme = f.path[0] === 'typography' ? ThemeTypography.shape : Theme.shape
      expect(Object.keys(inTheme)).toContain(f.path.at(-1))
    }
  })

  it('sets nested values and removes empty ones', () => {
    const base = Slide.parse({ id: 's' })
    const red = setField(base, ['style_overrides', 'primary'], '#f00')
    expect(getField(red, ['style_overrides', 'primary'])).toBe('#f00')
    expect(setField(red, ['style_overrides', 'primary'], '')).toEqual(base)
    expect(setField({ ...base, tags: ['a'] }, ['tags'], [])).toEqual(base)
  })
})

describe('footer fields', () => {
  const pageNumber = FOOTER_FIELDS.find((f) => f.path[1] === 'page_number')!
  const deck = Manifest.parse({ title: 'T' })

  it('shows page numbers as on whenever the renderer draws them', () => {
    expect(isOn(deck, pageNumber)).toBe(false)
    expect(isOn({ ...deck, footer: {} }, pageNumber)).toBe(true)
    expect(isOn(setField(deck, ['footer', 'text'], 'x'), pageNumber)).toBe(true)
    expect(isOn({ ...deck, footer: { page_number: false } }, pageNumber)).toBe(false)
  })

  it('removes a footer that shows nothing', () => {
    expect(cleanFooter({ ...deck, footer: { page_number: false } })).not.toHaveProperty('footer')
    const text = { ...deck, footer: { page_number: false, text: 'x' } }
    expect(cleanFooter(text)).toBe(text)
    expect(cleanFooter({ ...deck, footer: {} })).toHaveProperty('footer')
  })
})

describe('mergeOverflows', () => {
  it('records, clears and ignores reports', () => {
    const one = mergeOverflows(new Map(), [{ slideId: 'a', overshoot: 12.4 }], 'a')
    expect([...one]).toEqual([['a', 12]])
    expect(mergeOverflows(one, [{ slideId: 'a', overshoot: 12 }], 'a')).toBe(one)
    expect(mergeOverflows(one, [], 'a').size).toBe(0)
    expect(mergeOverflows(one, [], 'b')).toBe(one)
    // Scaled to fit: listed, but nothing is cut.
    expect(mergeOverflows(one, [{ slideId: 'a', fit: 0.9 }], 'a').size).toBe(0)
    expect(mergeOverflows(one, 'nonsense', 'a')).toBe(one)
  })
})
