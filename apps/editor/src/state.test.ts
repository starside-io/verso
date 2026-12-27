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
  deckErrors,
  duplicateSlide,
  editNotice,
  focusedSlot,
  goToIssue,
  issues,
  loadError,
  loadErrors,
  manifest,
  redo,
  slides,
  status,
  syncFromDisk,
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

describe('following changes on disk', () => {
  // What the viewer serves. A string stands for a request that fails with it.
  let disk: { manifest: object | string; slides: Record<string, unknown>; themes: unknown[] }

  beforeEach(() => {
    disk = {
      manifest: { title: 'T', slide_order: ['one', 'old'] },
      slides: { one: twoCol, old: legacy },
      themes: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string, init?: RequestInit) => {
        if (init) {
          const slide = JSON.parse(String(init.body))
          requests.push({ method: init.method!, path, body: slide })
          disk.slides[slide.id] = slide
          return Response.json({ ok: true })
        }
        const body = disk[path.slice('/__verso/'.length) as keyof typeof disk]
        return typeof body === 'string'
          ? Response.json({ error: body }, { status: 500 })
          : Response.json(body)
      }),
    )
    loadErrors.value = new Map()
    deckErrors.value = []
    loadError.value = null
  })

  const sync = async () => {
    syncFromDisk()
    await new Promise((r) => setTimeout(r, 200))
  }
  const retitled = (title: string) => ({ ...twoCol, title })

  it('changes nothing when the files match what is in memory', async () => {
    const [before, deck] = [slides.value, manifest.value]
    await sync()
    expect(slides.value).toBe(before)
    expect(manifest.value).toBe(deck)
  })

  it('takes over an edited slide, and undo brings the old one back', async () => {
    disk.slides.one = retitled('From disk')
    await sync()
    expect(activeSlide.value?.title).toBe('From disk')
    expect(slides.value.get('old')).toBe(legacy)
    await undo()
    expect(activeSlide.value).toEqual(twoCol)
  })

  it('lists a broken file and recovers when it is fixed', async () => {
    disk.slides.one = { $error: 'Unexpected token' }
    await sync()
    expect(activeSlide.value).toBeNull()
    expect(activeSlideId.value).toBe('one')
    expect(issues.value[0]).toMatchObject({ slideId: 'one', code: 'json-invalid' })
    disk.slides.one = retitled('Fixed')
    await sync()
    expect(activeSlide.value?.title).toBe('Fixed')
    expect(issues.value.filter((i) => i.severity === 'error')).toEqual([])
  })

  it('keeps an edit that is waiting to be fixed while other files change', async () => {
    await sync()
    const broken = removeBlockAt(twoCol, ['left', 0])
    applySlide(broken)
    disk.slides.old = { ...legacy, title: 'Changed' }
    await sync()
    expect(slides.value.get('old')?.title).toBe('Changed')
    expect(activeSlide.value?.slots?.left).toBeUndefined()
    expect(unsavedSlides.value.has('one')).toBe(true)

    // Its own file changing wins, with the edit one undo away.
    disk.slides.one = retitled('Theirs')
    await sync()
    expect(activeSlide.value?.title).toBe('Theirs')
    expect(unsavedSlides.value.size).toBe(0)
    await undo()
    expect(activeSlide.value?.slots?.left).toBeUndefined()
  })

  it('waits for its own writes, so a newer edit is never overwritten', async () => {
    syncFromDisk()
    for (const title of ['a', 'ab', 'abc']) {
      applySlide({ ...activeSlide.value!, title })
      await new Promise((r) => setTimeout(r, 70))
    }
    await sync()
    expect(activeSlide.value?.title).toBe('abc')
  })

  it('keeps the last good deck while deck.json is broken', async () => {
    disk.manifest = 'Failed to read deck.json: Unexpected end'
    await sync()
    expect(manifest.value?.title).toBe('T')
    expect(loadError.value).toBeNull()
    expect(issues.value[0]?.message).toMatch(/deck\.json: Unexpected end/)
    disk.manifest = { title: 'Back', slide_order: ['old'] }
    await sync()
    expect(manifest.value?.title).toBe('Back')
    expect(issues.value.map((i) => i.code)).toEqual(['orphan-slide'])
  })

  it('opens the deck once a broken deck.json is fixed', async () => {
    manifest.value = null
    disk.manifest = { title: 5 }
    await sync()
    expect(loadError.value).toMatch(/^deck\.json: title expected string/)
    disk.manifest = { title: 'Back', slide_order: ['one', 'old'] }
    await sync()
    expect(loadError.value).toBeNull()
    expect(activeSlide.value?.id).toBe('one')
  })
})
