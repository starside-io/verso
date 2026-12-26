import { type LayoutDef, mapContentToSlots } from '@starside-io/verso-runtime'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'

/**
 * Convert a slide from positional `content` to named `slots`, using the
 * layout's own mapping, so it renders the same. Pure: returns a new slide, or
 * the input when there is nothing to convert (already on slots, no content, or
 * a layout without slots).
 *
 * Blocks the layout never showed stay in `content` so nothing is lost;
 * `validateSlide` reports them as `content-not-rendered`.
 *
 * Caveat: the mapping runs on all blocks at once. When a positional split
 * depends on blocks being filtered out by `path_include` / `path_exclude`, a
 * path that hides some of them can lay out differently after migration.
 */
export const migrateSlideToSlots = (slide: Slide, layout: LayoutDef): Slide => {
  if (slide.slots) return slide

  const slots: Record<string, ContentBlock[]> = {}
  const moved = new Set<number>()
  for (const [name, indices] of Object.entries(mapContentToSlots(layout, slide.content))) {
    if (indices.length === 0) continue
    slots[name] = indices.map((i) => slide.content[i]!)
    for (const i of indices) moved.add(i)
  }
  if (moved.size === 0) return slide

  return { ...slide, slots, content: slide.content.filter((_, i) => !moved.has(i)) }
}
