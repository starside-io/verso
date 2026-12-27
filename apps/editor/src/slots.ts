import { builtInLayouts, layoutCatalog, migrateSlideToSlots } from '@starside-io/verso-layouts'
import {
  type BlockPath,
  type LayoutDef,
  type LayoutSlotDef,
  buildRegistry,
  formatIssues,
  isBlockingIssue,
  mapContentToSlots,
  splitBlockPath,
  validateSlide,
} from '@starside-io/verso-runtime'
import { builtInComponents } from '@starside-io/verso-runtime/components'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'
import { getBlockAt, removeBlockAt } from './blockTree'
import { isPlaceholder, placeholderBlock, scaffoldSlide } from './scaffold'

// Layout-aware slide edits. The editor only knows the built-in layouts; slides
// on a custom layout fall back to edits that need no metadata.
export const registry = buildRegistry({
  builtIn: { layouts: builtInLayouts, components: builtInComponents },
})

/** Why this slide cannot be saved, or null when it can. */
export const slideProblem = (slide: Slide): string | null => {
  const blocking = validateSlide(slide, registry).filter(isBlockingIssue)
  return blocking.length > 0 ? formatIssues(blocking) : null
}

const slotDefs = (layout: LayoutDef | undefined): LayoutSlotDef[] => layout?.meta?.slots ?? []

export const slotDefsOf = (slide: Slide): LayoutSlotDef[] =>
  slotDefs(registry.layouts.get(slide.layout))

export const layoutLabel = (name: string): string =>
  layoutCatalog.find((l) => l.name === name)?.label ?? name

export const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`

export const accepts = (def: LayoutSlotDef, block: ContentBlock): boolean =>
  !def.accepts || def.accepts.includes(block.type)

export const hasRoom = (def: LayoutSlotDef, count: number): boolean =>
  def.max === undefined || count < def.max

/** "1 to 3 blocks", or an empty string when the slot takes any number. */
export const slotCountHint = ({ min = 0, max }: LayoutSlotDef): string => {
  if (max === undefined) return min > 0 ? `at least ${plural(min, 'block')}` : ''
  if (min === max) return plural(max, 'block')
  return min > 0 ? `${min} to ${max} blocks` : `up to ${plural(max, 'block')}`
}

// --- Switching layouts -----------------------------------------------------

type Slots = Record<string, ContentBlock[]>

/**
 * The slide's blocks in reading order, grouped by the slot that shows them.
 * `hidden` holds the ones the current layout does not show.
 */
const groupBlocks = (
  slide: Slide,
): { groups: [string, ContentBlock[]][]; hidden: Slide['content'] } => {
  const layout = registry.layouts.get(slide.layout)
  const source = layout ? migrateSlideToSlots(slide, layout) : slide
  const slots = source.slots ?? {}
  // The order the layout declares, not JSON key order.
  const names = [...new Set([...slotDefs(layout).map((s) => s.name), ...Object.keys(slots)])]
  const groups = names
    .map((name): [string, ContentBlock[]] => [
      name,
      (slots[name] ?? []).filter((b) => !isPlaceholder(b)),
    ])
    .filter(([, blocks]) => blocks.length > 0)
  if (groups.length === 0 && source.content.length > 0) {
    return { groups: [['content', source.content]], hidden: [] }
  }
  return { groups, hidden: source.content }
}

/** Put blocks where they are wanted; whatever a slot refuses is left over. */
const place = (
  defs: LayoutSlotDef[],
  wanted: Slots,
  unplaced: ContentBlock[],
): { slots: Slots; leftover: ContentBlock[] } => {
  const slots: Slots = {}
  const leftover: ContentBlock[] = []
  for (const def of defs) {
    const kept: ContentBlock[] = []
    for (const block of wanted[def.name] ?? []) {
      if (accepts(def, block) && hasRoom(def, kept.length)) kept.push(block)
      else leftover.push(block)
    }
    slots[def.name] = kept
  }
  return { slots, leftover: [...leftover, ...unplaced] }
}

export interface LayoutSwitch {
  slide: Slide
  /** What the user should know: moved, added or hidden blocks. */
  notice: string | null
}

/**
 * Change a slide's layout and carry its blocks into the new slots: by name when
 * the names match, else slot by slot, else by the positional rules the new
 * layout uses for flat content. Blocks that fit nowhere go to the last slot that
 * takes them. Slots left below their minimum get placeholder blocks, so the
 * result can always be saved.
 */
export const switchLayout = (slide: Slide, layoutName: string): LayoutSwitch => {
  const target = registry.layouts.get(layoutName)
  if (!target) return { slide: { ...slide, layout: layoutName }, notice: null }

  const defs = slotDefs(target)
  const { groups, hidden } = groupBlocks(slide)
  const flat = groups.flatMap(([, blocks]) => blocks)

  // Nothing but scaffolding so far: start again from the new layout's own.
  if (flat.length === 0 && hidden.length === 0 && Object.values(slide.slots ?? {}).flat().length) {
    const { slots } = scaffoldSlide(slide.id, '', layoutName)
    return { slide: { ...slide, layout: layoutName, slots }, notice: null }
  }

  const attempts: { slots: Slots; leftover: ContentBlock[] }[] = []
  if (groups.every(([name]) => defs.some((d) => d.name === name))) {
    attempts.push(place(defs, Object.fromEntries(groups), []))
  }
  const bySlot = place(
    defs,
    Object.fromEntries(defs.map((d, i) => [d.name, groups[i]?.[1] ?? []])),
    groups.slice(defs.length).flatMap(([, blocks]) => blocks),
  )
  const positions = mapContentToSlots(target, flat)
  const shown = new Set(Object.values(positions).flat())
  const byPosition = place(
    defs,
    Object.fromEntries(
      Object.entries(positions).map(([name, indices]) => [name, indices.map((i) => flat[i]!)]),
    ),
    flat.filter((_, i) => !shown.has(i)),
  )
  // Several filled slots mean the author grouped the blocks: keep the groups,
  // even if a slot stays empty. A single one is free to be split up.
  const cost = (a: { slots: Slots; leftover: ContentBlock[] }): number => {
    const empty = defs.filter((d) => a.slots[d.name]!.length < (d.min ?? 0)).length
    return a.leftover.length * 100 + (groups.length > 1 ? 0 : empty)
  }
  attempts.push(...(groups.length > 1 ? [bySlot, byPosition] : [byPosition, bySlot]))
  const { slots, leftover } = attempts.reduce((best, next) =>
    cost(next) < cost(best) ? next : best,
  )

  const notes: string[] = []
  const homeless: ContentBlock[] = []
  const movedTo = new Map<string, number>()
  for (const block of leftover) {
    const home = [...defs]
      .reverse()
      .find((def) => accepts(def, block) && hasRoom(def, slots[def.name]!.length))
    if (!home) homeless.push(block)
    else {
      slots[home.name]!.push(block)
      movedTo.set(home.name, (movedTo.get(home.name) ?? 0) + 1)
    }
  }
  for (const [name, count] of movedTo) {
    notes.push(`${plural(count, 'block')} had no matching slot and moved to "${name}".`)
  }
  if (homeless.length > 0) {
    notes.push(
      `${plural(homeless.length, 'block')} cannot be shown in ${layoutLabel(layoutName)}. The slide keeps them under "Not shown".`,
    )
  }

  const filled: string[] = []
  for (const def of defs) {
    const blocks = slots[def.name]!
    const missing = (def.min ?? 0) - blocks.length
    if (missing <= 0) continue
    for (let i = 0; i < missing; i++) {
      blocks.push(placeholderBlock(layoutName, def, blocks.length))
    }
    filled.push(`"${def.name}"`)
  }
  if (filled.length > 0) notes.push(`Placeholder blocks were added to ${filled.join(' and ')}.`)

  const used = Object.fromEntries(Object.entries(slots).filter(([, blocks]) => blocks.length > 0))
  return {
    slide: {
      ...slide,
      layout: layoutName,
      slots: defs.length > 0 ? used : undefined,
      content: [...homeless, ...hidden],
    },
    notice: notes.length > 0 ? notes.join(' ') : null,
  }
}

// --- Converting legacy slides ----------------------------------------------

/** The slide in slot form, or null when there is nothing to convert. */
export const convertToSlots = (slide: Slide): Slide | null => {
  const layout = registry.layouts.get(slide.layout)
  if (!layout || slide.slots) return null
  const next = migrateSlideToSlots(slide, layout)
  // A slide that renders today must stay savable after the conversion.
  return next === slide || slideProblem(next) ? null : next
}

// --- Adding and moving blocks ----------------------------------------------

export const addBlockToSlot = (
  slide: Slide,
  slot: string,
  block: ContentBlock,
): { slide: Slide; path: BlockPath } => {
  const blocks = [...(slide.slots?.[slot] ?? []), block]
  return {
    slide: { ...slide, slots: { ...slide.slots, [slot]: blocks } },
    path: [slot, blocks.length - 1],
  }
}

/** Slots of this slide that can take one more block of this type. */
export const slotsFor = (slide: Slide, block: ContentBlock): string[] =>
  slotDefsOf(slide)
    .filter((def) => accepts(def, block) && hasRoom(def, slide.slots?.[def.name]?.length ?? 0))
    .map((def) => def.name)

/**
 * Add a block to a slide and return its address, or null when no slot takes it.
 * On a slot slide it goes to the selected block's slot if it fits there, else to
 * the first slot that takes it.
 */
export const appendBlock = (
  slide: Slide,
  block: ContentBlock,
  selected: BlockPath | null,
): { slide: Slide; path: BlockPath } | null => {
  const known = registry.layouts.has(slide.layout)
  if (slide.slots || (known && slide.content.length === 0)) {
    const near = selected ? splitBlockPath(selected).slot : undefined
    const fitting = slotsFor(slide, block)
    if (near !== undefined && fitting.includes(near)) return addBlockToSlot(slide, near, block)
    if (fitting[0] !== undefined) return addBlockToSlot(slide, fitting[0], block)
    if (known) return null
    // Unknown layout: any slot the slide already uses will do.
    const slot = near ?? Object.keys(slide.slots ?? {})[0]
    if (slot !== undefined) return addBlockToSlot(slide, slot, block)
  }
  return { slide: { ...slide, content: [...slide.content, block] }, path: [slide.content.length] }
}

/** Move a block, from wherever it is, to the end of a slot. */
export const moveBlockToSlot = (
  slide: Slide,
  path: BlockPath,
  slot: string,
): { slide: Slide; path: BlockPath } | null => {
  const block = getBlockAt(slide, path)
  return block ? addBlockToSlot(removeBlockAt(slide, path), slot, block) : null
}
