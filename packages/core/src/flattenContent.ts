import type { ContentBlock, Slide } from '@starside-io/verso-schema'

const blockMatchesPath = (block: ContentBlock, pathId: string): boolean => {
  if (block.path_exclude?.includes(pathId)) return false
  if (block.path_include && block.path_include.length > 0) {
    return block.path_include.includes(pathId)
  }
  return true
}

export const flattenContent = (slide: Slide, pathId: string): ContentBlock[] =>
  slide.content.filter((b) => blockMatchesPath(b, pathId))

/** A slot block plus its index in the unfiltered `slide.slots[name]` array. */
export interface IndexedSlotBlock {
  block: ContentBlock
  index: number
}

/**
 * Path-filtered view of `slide.slots`. Keeps the source index of every block so
 * callers can address it in the slide JSON even when a sibling was filtered out.
 */
export const flattenSlots = (slide: Slide, pathId: string): Record<string, IndexedSlotBlock[]> =>
  Object.fromEntries(
    Object.entries(slide.slots ?? {}).map(([name, blocks]) => [
      name,
      blocks
        .map((block, index) => ({ block, index }))
        .filter(({ block }) => blockMatchesPath(block, pathId)),
    ]),
  )
