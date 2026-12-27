import { type BlockPath, splitBlockPath } from '@starside-io/verso-runtime'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'

// Read and update blocks by address. An address points into `slide.content`
// ([2, 0]) or into a named slot (['left', 0, 1]); see BlockPath in verso-core.

/** The blocks inside a card or panel, or null for a block that holds none. */
export const childrenOf = (b: ContentBlock): ContentBlock[] | null => {
  if (b.type !== 'card' && b.type !== 'panel') return null
  const content = (b as { content?: unknown }).content
  return Array.isArray(content) ? (content as ContentBlock[]) : null
}

const rootBlocks = (slide: Slide, slot: string | undefined): ContentBlock[] =>
  slot === undefined ? slide.content : (slide.slots?.[slot] ?? [])

const withRootBlocks = (slide: Slide, slot: string | undefined, blocks: ContentBlock[]): Slide => {
  if (slot === undefined) return { ...slide, content: blocks }
  if (blocks.length > 0) return { ...slide, slots: { ...slide.slots, [slot]: blocks } }
  // An empty slot is the same as an absent one, and a misspelled one goes away.
  const { [slot]: _emptied, ...slots } = slide.slots ?? {}
  return { ...slide, slots }
}

/** Rewrite the sibling list that holds the addressed block, copying its ancestors. */
const updateSiblings = (
  slide: Slide,
  path: BlockPath,
  update: (siblings: ContentBlock[], index: number) => ContentBlock[],
): Slide => {
  const { slot, indices } = splitBlockPath(path)
  if (indices.length === 0) return slide
  const descend = (blocks: ContentBlock[], depth: number): ContentBlock[] => {
    const index = indices[depth]!
    if (depth === indices.length - 1) return update(blocks, index)
    return blocks.map((b, i) => {
      const children = i === index ? childrenOf(b) : null
      return children ? ({ ...b, content: descend(children, depth + 1) } as ContentBlock) : b
    })
  }
  return withRootBlocks(slide, slot, descend(rootBlocks(slide, slot), 0))
}

export const getBlockAt = (slide: Slide, path: BlockPath): ContentBlock | null => {
  const { slot, indices } = splitBlockPath(path)
  let siblings: ContentBlock[] = rootBlocks(slide, slot)
  let block: ContentBlock | undefined
  for (const index of indices) {
    block = siblings[index]
    if (!block) return null
    siblings = childrenOf(block) ?? []
  }
  return block ?? null
}

export const replaceBlockAt = (slide: Slide, path: BlockPath, next: ContentBlock): Slide =>
  updateSiblings(slide, path, (siblings, index) => siblings.map((b, i) => (i === index ? next : b)))

export const removeBlockAt = (slide: Slide, path: BlockPath): Slide =>
  updateSiblings(slide, path, (siblings, index) => siblings.filter((_b, i) => i !== index))

/** Insert a block so that it ends up at `path`. The parent has to exist. */
export const insertBlockAt = (slide: Slide, path: BlockPath, block: ContentBlock): Slide =>
  updateSiblings(slide, path, (siblings, index) => [
    ...siblings.slice(0, index),
    block,
    ...siblings.slice(index),
  ])

/** Move a block among its siblings. See blockMove.ts for moves between lists. */
export const moveBlockAt = (slide: Slide, path: BlockPath, delta: -1 | 1): Slide =>
  updateSiblings(slide, path, (siblings, index) => {
    const target = index + delta
    if (target < 0 || target >= siblings.length) return siblings
    const next = siblings.slice()
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item!)
    return next
  })

export interface FlatBlock {
  block: ContentBlock
  path: BlockPath
  /** 0 for blocks directly in a slot, 1 for their children, and so on. */
  depth: number
}

/** Every block of the slide with its address: slots first, then `content`. */
export const flattenBlocks = (slide: Slide): FlatBlock[] => {
  const out: FlatBlock[] = []
  const walk = (blocks: ContentBlock[], parent: BlockPath, depth: number) => {
    blocks.forEach((block, i) => {
      const path: BlockPath = [...parent, i]
      out.push({ block, path, depth })
      walk(childrenOf(block) ?? [], path, depth + 1)
    })
  }
  for (const [slot, blocks] of Object.entries(slide.slots ?? {})) walk(blocks, [slot], 0)
  walk(slide.content, [], 0)
  return out
}
