import { type BlockPath, splitBlockPath } from '@starside-io/verso-runtime'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'
import { childrenOf, getBlockAt, insertBlockAt, removeBlockAt } from './blockTree'
import { accepts, hasRoom, plural, registry, slotDefsOf } from './slots'

// Moving a block anywhere in the slide: within a list, to another slot, into or
// out of a card or panel. Used by drag and drop and by the keyboard.

export interface DropTarget {
  /** The list to drop into: [] is `content`, ['left'] a slot, ['left', 0] a card. */
  parent: BlockPath
  /** Position in that list as it is now, before the block leaves its old place. */
  index: number
}

const parentOf = (path: BlockPath): BlockPath => path.slice(0, -1) as BlockPath
const lastIndex = (path: BlockPath): number => path[path.length - 1] as number

const startsWith = (path: BlockPath, prefix: BlockPath): boolean =>
  prefix.every((part, i) => path[i] === part)

const samePath = (a: BlockPath, b: BlockPath): boolean =>
  a.length === b.length && startsWith(a, b)

/** The blocks in a list, or null when there is no such list. */
const blocksIn = (slide: Slide, parent: BlockPath): ContentBlock[] | null => {
  const { slot, indices } = splitBlockPath(parent)
  if (indices.length === 0) return slot === undefined ? slide.content : (slide.slots?.[slot] ?? [])
  const container = getBlockAt(slide, parent)
  return container && childrenOf(container)
}

/** Why a block cannot be dropped there, or null when it can. */
export const dropProblem = (slide: Slide, from: BlockPath, target: DropTarget): string | null => {
  const block = getBlockAt(slide, from)
  if (!block || !blocksIn(slide, target.parent)) return 'This block is no longer there.'
  if (startsWith(target.parent, from)) return 'A block cannot go inside itself.'

  // A card takes any block, and so does the list the block is already in.
  const { slot, indices } = splitBlockPath(target.parent)
  if (indices.length > 0 || samePath(parentOf(from), target.parent)) return null

  if (slot === undefined) {
    return slide.slots ? 'Blocks have to be in a slot to show on the slide.' : null
  }
  const def = slotDefsOf(slide).find((d) => d.name === slot)
  if (!def) {
    // Only the built-in layouts are known here.
    return registry.layouts.has(slide.layout) ? `This layout has no slot "${slot}".` : null
  }
  if (!accepts(def, block)) {
    return `"${slot}" takes only ${def.accepts!.join(' or ')} blocks, not ${block.type}.`
  }
  if (!hasRoom(def, slide.slots?.[slot]?.length ?? 0)) {
    return `"${slot}" is full. It takes ${plural(def.max!, 'block')}.`
  }
  return null
}

/** Move a block and return its new address, or null when nothing would change. */
export const moveBlock = (
  slide: Slide,
  from: BlockPath,
  target: DropTarget,
): { slide: Slide; path: BlockPath } | null => {
  const block = getBlockAt(slide, from)
  if (!block || dropProblem(slide, from, target)) return null

  const home = parentOf(from)
  const at = lastIndex(from)
  let { index } = target
  const parent = [...target.parent]
  // Taking the block out shifts everything after it in its old list by one:
  // either the drop position itself or a card the drop position is inside of.
  if (samePath(home, target.parent)) {
    if (index > at) index--
    if (index === at) return null
  } else if (parent.length > home.length && startsWith(target.parent, home)) {
    const step = parent[home.length] as number
    if (step > at) parent[home.length] = step - 1
  }
  const path = [...parent, index] as BlockPath
  return { slide: insertBlockAt(removeBlockAt(slide, from), path, block), path }
}

export type MoveKey = 'up' | 'down' | 'in' | 'out'

/**
 * Where a keyboard move goes. `up` and `down` stay in the list, `in` enters the
 * card or panel right above, `out` leaves the current one and lands after it.
 */
export const keyboardTarget = (slide: Slide, from: BlockPath, key: MoveKey): DropTarget | null => {
  const parent = parentOf(from)
  const at = lastIndex(from)
  const count = blocksIn(slide, parent)?.length ?? 0
  if (key === 'up') return at > 0 ? { parent, index: at - 1 } : null
  if (key === 'down') return at < count - 1 ? { parent, index: at + 2 } : null
  if (key === 'in') {
    if (at === 0) return null
    const above = [...parent, at - 1] as BlockPath
    const inside = blocksIn(slide, above)
    return inside && { parent: above, index: inside.length }
  }
  if (splitBlockPath(parent).indices.length === 0) return null
  return { parent: parentOf(parent), index: lastIndex(parent) + 1 }
}

/**
 * The drop position for a pointer over a block row. `offset` runs from 0 at the
 * top edge to 1 at the bottom. The middle of a card or panel means "inside".
 */
export const targetOnRow = (slide: Slide, path: BlockPath, offset: number): DropTarget => {
  const parent = parentOf(path)
  const at = lastIndex(path)
  const block = getBlockAt(slide, path)
  const children = block && childrenOf(block)
  if (!children) return { parent, index: offset < 0.5 ? at : at + 1 }
  if (offset < 0.25) return { parent, index: at }
  if (offset < 0.75) return { parent: path, index: children.length }
  // Just below the row of a filled card is the place of its first block.
  return children.length > 0 ? { parent: path, index: 0 } : { parent, index: at + 1 }
}
