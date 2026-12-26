import { builtInLayouts, migrateSlideToSlots } from '@starside-io/verso-layouts'
import {
  type BlockPath,
  type LayoutDef,
  type LayoutSlotDef,
  buildRegistry,
  formatIssues,
  isBlockingIssue,
  splitBlockPath,
  validateSlide,
} from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'

// Layout-aware slide edits. The editor only knows the built-in layouts; slides
// on a custom layout fall back to edits that need no metadata.
const registry = buildRegistry({
  builtIn: { layouts: builtInLayouts, components: builtInComponents },
})

/** Why this slide cannot be saved, or null when it can. */
export const slideProblem = (slide: Slide): string | null => {
  const blocking = validateSlide(slide, registry).filter(isBlockingIssue)
  return blocking.length > 0 ? formatIssues(blocking) : null
}

const slotDefs = (layout: LayoutDef | undefined): LayoutSlotDef[] => layout?.meta?.slots ?? []

/**
 * Change a slide's layout. Slots carry over when the new layout has the same
 * names. Otherwise the blocks are laid out again by the new layout's positional
 * rules, and any it has no room for are kept in `content`.
 */
export const switchLayout = (slide: Slide, layoutName: string): Slide => {
  const target = registry.layouts.get(layoutName)
  if (!slide.slots || !target) return { ...slide, layout: layoutName }

  const slots = slide.slots
  const filled = Object.keys(slots).filter((name) => slots[name]!.length > 0)
  const available = slotDefs(target).map((s) => s.name)
  if (filled.length > 0 && filled.every((name) => available.includes(name))) {
    return {
      ...slide,
      layout: layoutName,
      slots: Object.fromEntries(filled.map((name) => [name, slots[name]!])),
    }
  }

  // Reading order: the order the current layout declares, not JSON key order.
  const declared = slotDefs(registry.layouts.get(slide.layout)).map((s) => s.name)
  const order = [...new Set([...declared, ...filled])]
  const content = [...order.flatMap((name) => slots[name] ?? []), ...slide.content]
  return migrateSlideToSlots({ ...slide, layout: layoutName, slots: undefined, content }, target)
}

/**
 * Add a block to a slide and return its address. On a slot slide it goes to the
 * selected block's slot if it fits there, else to the first slot that takes it.
 */
export const appendBlock = (
  slide: Slide,
  block: ContentBlock,
  selected: BlockPath | null,
): { slide: Slide; path: BlockPath } => {
  const { slots } = slide
  if (slots) {
    const defs = slotDefs(registry.layouts.get(slide.layout))
    const fits = (def: LayoutSlotDef): boolean =>
      (!def.accepts || def.accepts.includes(block.type)) &&
      (def.max === undefined || (slots[def.name]?.length ?? 0) < def.max)
    const near = selected ? splitBlockPath(selected).slot : undefined
    const candidates = defs.filter(fits)
    const name = (candidates.find((d) => d.name === near) ?? candidates[0])?.name
    // Unknown layout: any slot the slide already uses will do.
    const slot = name ?? (defs.length === 0 ? (near ?? Object.keys(slots)[0]) : undefined)
    if (slot !== undefined) {
      const blocks = [...(slots[slot] ?? []), block]
      return {
        slide: { ...slide, slots: { ...slots, [slot]: blocks } },
        path: [slot, blocks.length - 1],
      }
    }
  }
  return { slide: { ...slide, content: [...slide.content, block] }, path: [slide.content.length] }
}
