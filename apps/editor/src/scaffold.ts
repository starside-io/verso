import { builtInLayouts } from '@starside-io/verso-layouts'
import {
  type LayoutSlotDef,
  placeholderFor,
  scaffoldSlide as scaffold,
} from '@starside-io/verso-runtime'
import { type ContentBlock, Slide } from '@starside-io/verso-schema'

const layouts = new Map(builtInLayouts.map((l) => [l.name, l]))

/** A complete, valid slide for a layout, filled with neutral placeholders. */
export const scaffoldSlide = (id: string, title: string, layoutName: string): Slide =>
  Slide.parse(scaffold(id, layoutName, layouts.get(layoutName), { title, placeholders: true }))

const examples = new Map(
  [...layouts.keys()].map((name) => [name, scaffoldSlide(name, name, name).slots ?? {}] as const),
)

const placeholders = new Set(
  [...examples.values()]
    .flatMap((slots) => Object.values(slots).flat())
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
  const samples = examples.get(layoutName)?.[slot.name] ?? []
  const type = slot.accepts?.[0] ?? 'text'
  const block =
    samples[index % Math.max(1, samples.length)] ?? placeholderFor({ type } as ContentBlock)
  return structuredClone(block)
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
