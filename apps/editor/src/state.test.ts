import { type ContentBlock, Manifest, Slide } from '@starside-io/verso-schema'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { removeBlockAt } from './blockTree'
import {
  activeBlockPath,
  activeSlide,
  activeSlideId,
  addSlide,
  applySlide,
  canUndo,
  changeLayout,
  convertDeck,
  duplicateSlide,
  editNotice,
  focusedSlot,
  goToIssue,
  issues,
  manifest,
  redo,
  slides,
  status,
  undo,
  unsavedSlides,
} from './state'

const text = (value: string): ContentBlock => ({ type: 'text', text: value })
const twoCol = Slide.parse({
  id: 'one',
  layout: 'two-col',
  slots: { left: [text('a')], right: [text('b')] },
})
const legacy = Slide.parse({ id: 'old', layout: 'two-col', content: [text('c'), text('d')] })

const requests: { method: string; path: string; body: any }[] = []

beforeEach(() => {
  requests.length = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init: RequestInit) => {
      requests.push({ method: init.method!, path, body: JSON.parse(String(init.body)) })
      return new Response('{"ok":true}')
    }),
  )
  manifest.value = Manifest.parse({ title: 'T', slide_order: ['one', 'old'] })
  slides.value = new Map([
    ['one', twoCol],
    ['old', legacy],
  ])
  unsavedSlides.value = new Set()
  activeSlideId.value = 'one'
  activeBlockPath.value = null
})

const settle = () => new Promise((r) => setTimeout(r, 0))

describe('editor state', () => {
  it('undoes and redoes a layout switch', async () => {
    changeLayout('three-col')
    await settle()
    expect(activeSlide.value?.layout).toBe('three-col')
    expect(editNotice.value).toMatch(/Placeholder/)
    expect(canUndo.value).toBe(true)
    await undo()
    expect(activeSlide.value).toEqual(twoCol)
    expect(editNotice.value).toBeNull()
    await redo()
    expect(activeSlide.value?.layout).toBe('three-col')
    expect(requests.map((r) => r.body.layout)).toEqual(['three-col', 'two-col', 'three-col'])
  })

  it('holds an edit with errors back until it is fixed', async () => {
    applySlide(removeBlockAt(twoCol, ['left', 0]))
    await settle()
    expect(requests).toEqual([])
    expect(unsavedSlides.value.has('one')).toBe(true)
    expect(status.value.message).toBe('Not saved: 1 error on this slide')
    const [issue] = issues.value
    expect(issue?.code).toBe('slot-too-few-blocks')
    goToIssue(issue!)
    expect(focusedSlot.value).toBe('left')

    applySlide({ ...twoCol, slots: { ...twoCol.slots, left: [text('new')] } })
    await settle()
    expect(requests).toHaveLength(1)
    expect(unsavedSlides.value.size).toBe(0)
  })

  it('returns the reason when the schema refuses an edit', () => {
    const bad = { type: 'chart', kind: 'column', categories: ['a'], series: [] } as ContentBlock
    expect(applySlide({ ...twoCol, slots: { left: [bad], right: [] } })).toMatch(/series/)
    expect(activeSlide.value).toBe(twoCol)
  })

  it('creates and duplicates slides with complete content, after their neighbour', async () => {
    await duplicateSlide('one')
    expect(requests.map((r) => [r.method, r.path])).toEqual([
      ['PUT', '/__verso/slide/one-copy'],
      ['POST', '/__verso/slide/reorder'],
    ])
    expect(requests[0]?.body).toEqual({ ...twoCol, id: 'one-copy' })
    await addSlide('fresh', 'Fresh', 'two-col')
    expect(manifest.value?.slide_order).toEqual(['one', 'one-copy', 'fresh', 'old'])
    expect(activeSlideId.value).toBe('fresh')
    expect(status.value.kind).toBe('ok')
  })

  it('converts the whole deck to slots', async () => {
    await convertDeck()
    expect(requests).toHaveLength(1)
    expect(slides.value.get('old')?.slots).toEqual({ left: [text('c')], right: [text('d')] })
  })
})
