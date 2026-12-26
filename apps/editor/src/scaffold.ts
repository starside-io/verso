import { layoutCatalog } from '@starside-io/verso-layouts'
import type { LayoutSlotDef } from '@starside-io/verso-runtime'
import { type BulletItem, type ContentBlock, Slide } from '@starside-io/verso-schema'
import { blockStub } from './blocks'

// New slides start from the layout's catalog example: same slots, same kinds of
// blocks, with the words replaced so no example fact ends up in a real deck.

export const PLACEHOLDER_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><path fill="#8b8f9c" fill-opacity=".28" d="M0 0h1200v800H0z"/><path fill="#8b8f9c" fill-opacity=".45" d="m240 600 240-270 150 160 110-110 220 220z"/><circle cx="800" cy="250" r="55" fill="#8b8f9c" fill-opacity=".45"/></svg>',
)}`

const POINTS = ['First point', 'Second point', 'Third point']

const neutral = (block: ContentBlock): ContentBlock => {
  // The custom-block fallback types every field as unknown.
  const b = block as Record<string, any> & { type: string }
  const out = (() => {
    switch (b.type) {
      case 'heading':
        return { ...b, text: /\d/.test(b.text) ? '00%' : 'Heading' }
      case 'text':
        return { ...b, text: 'Add text here.' }
      case 'bullets':
        return { ...b, items: (b.items as BulletItem[]).slice(0, 3).map((_, i) => POINTS[i]) }
      case 'quote':
        return { ...b, text: 'Add the quote here.', attribution: 'Name, role' }
      case 'callout':
        return { ...b, text: 'Add the key message here.' }
      case 'badge':
        return { ...b, text: 'Label' }
      case 'icon':
        return { ...b, name: 'placeholder', label: undefined }
      case 'image':
        return { type: 'image', src: PLACEHOLDER_IMAGE, alt: 'Placeholder image' }
      case 'card':
      case 'panel':
        return {
          ...b,
          ...(b.header ? { header: 'Heading' } : {}),
          ...(b.icon ? { icon: 'placeholder' } : {}),
          content: (b.content as ContentBlock[]).map(neutral),
        }
      case 'accent-bar':
      case 'divider':
        return b
      default:
        return blockStub(b.type) ?? { type: 'text', text: 'Add text here.' }
    }
  })()
  // Drops undefined keys, so equality with a saved block works.
  return JSON.parse(JSON.stringify(out)) as ContentBlock
}

const examples = new Map(
  layoutCatalog.map((l) => {
    const slide = Slide.parse(l.example)
    const slots = Object.fromEntries(
      Object.entries(slide.slots ?? {}).map(([name, blocks]) => [name, blocks.map(neutral)]),
    )
    return [l.name, { slide, slots }] as const
  }),
)

const placeholders = new Set(
  [...examples.values()]
    .flatMap((e) => Object.values(e.slots).flat())
    .map((block) => JSON.stringify(block)),
)

/** True for a scaffolded block nobody has edited yet. */
export const isPlaceholder = (block: ContentBlock): boolean =>
  block.type !== 'accent-bar' && block.type !== 'divider' && placeholders.has(JSON.stringify(block))

/** Something to stand in slot position `index` until the author fills it. */
export const placeholderBlock = (
  layoutName: string,
  slot: LayoutSlotDef,
  index: number,
): ContentBlock => {
  const samples = examples.get(layoutName)?.slots[slot.name] ?? []
  const type = slot.accepts?.[0] ?? 'text'
  const block = samples[index % Math.max(1, samples.length)] ?? neutral({ type } as ContentBlock)
  return structuredClone(block)
}

/** A complete, valid slide for a layout. */
export const scaffoldSlide = (id: string, title: string, layoutName: string): Slide => {
  const example = examples.get(layoutName)
  if (!example) {
    return Slide.parse({ id, title, layout: layoutName, content: [blockStub('text')] })
  }
  const { slide, slots } = example
  return Slide.parse({
    id,
    title,
    layout: layoutName,
    ...(Object.keys(slots).length > 0 ? { slots: structuredClone(slots) } : {}),
    ...(slide.align ? { align: slide.align } : {}),
  })
}

export const isValidSlideId = (id: string): boolean => /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id)

/** File-safe id from a title: "Q3 results!" becomes "q3-results". */
export const slugify = (text: string, fallback = 'slide'): string =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || fallback

/** `base`, or `base-2`, `base-3` and so on until one is free. */
export const uniqueId = (base: string, taken: { has: (id: string) => boolean }): string => {
  if (!taken.has(base)) return base
  let i = 2
  while (taken.has(`${base}-${i}`)) i++
  return `${base}-${i}`
}
