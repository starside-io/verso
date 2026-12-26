import { flattenContent, flattenSlots } from '@starside-io/verso-core'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'
import type { LayoutDef, SlotBlock } from './types.js'

/**
 * Assign the blocks of a legacy `content` slide to the layout's slots. Returns
 * slot name to indices into `blocks`; blocks the layout never shows are absent.
 *
 * Layouts without an explicit `legacyContent` mapping but with declared slots
 * send everything to their first slot. Layouts without metadata have no slots.
 */
export const mapContentToSlots = (
  layout: LayoutDef,
  blocks: readonly ContentBlock[],
): Record<string, number[]> => {
  if (layout.legacyContent) return layout.legacyContent.toSlots(blocks)
  const first = layout.meta?.slots[0]
  return first ? { [first.name]: blocks.map((_, i) => i) } : {}
}

export interface ResolvedSlideBlocks {
  slots: Record<string, SlotBlock[]>
  blocks: ContentBlock[]
}

/**
 * Path-filtered blocks of a slide, both by slot and as one flat list.
 *
 * Every slot the layout declares is present in `slots`, possibly empty. Slot
 * slides are addressed by slot name and source index (`['left', 0]`). Legacy
 * slides keep the address they always had: the index in the filtered `content`.
 */
export const resolveSlideBlocks = (
  slide: Slide,
  layout: LayoutDef,
  pathId: string,
): ResolvedSlideBlocks => {
  const slots: Record<string, SlotBlock[]> = {}
  for (const slot of layout.meta?.slots ?? []) slots[slot.name] = []

  if (slide.slots) {
    for (const [name, entries] of Object.entries(flattenSlots(slide, pathId))) {
      slots[name] = entries.map(({ block, index }) => ({ block, path: [name, index] }))
    }
    const blocks = Object.values(slots).flatMap((entries) => entries.map((e) => e.block))
    return { slots, blocks }
  }

  const blocks = flattenContent(slide, pathId)
  for (const [name, indices] of Object.entries(mapContentToSlots(layout, blocks))) {
    slots[name] = indices.map((i) => ({ block: blocks[i]!, path: [i] }))
  }
  return { slots, blocks }
}
