import {
  type LayoutContext,
  type LegacyContentDef,
  type RenderResult,
  type SlotBlock,
  html,
  inline,
} from '@starside-io/verso-runtime'
import type {
  Align,
  ContentBlock,
  HeadingBlock,
  HorizontalAlign,
  ImageBlock,
  Slide,
  VerticalAlign,
  resolveZoneAlign,
} from '@starside-io/verso-schema'

// Helpers shared by the built-in layouts: title and zone markup, slot
// rendering, and the positional rules that map legacy `content` to slots.

// --- Alignment -------------------------------------------------------------

interface AlignDefaults {
  horizontal: HorizontalAlign
  vertical: VerticalAlign
}

// Flat resolver used for the root layout container. When the slide opts into
// per-zone alignment (align.title / align.content set), the renderer instead
// wraps header+title in `.verso-title-zone` and the blocks in
// `.verso-content-zone` so each can be aligned independently. See
// `resolveZoneAlign` and the `has-zones` CSS in styles.css.
export const resolveAlign = (
  override: Align | undefined,
  defaults: AlignDefaults,
): { h: HorizontalAlign; v: VerticalAlign } => ({
  h: override?.horizontal ?? defaults.horizontal,
  v: override?.vertical ?? defaults.vertical,
})

// --- Title and zones -------------------------------------------------------

export const headerBlock = (slide: Slide) =>
  slide.header ? html`<div class="verso-kicker">${inline(slide.header)}</div>` : ''

export const titleBlock = (slide: Slide, className = 'verso-title') =>
  slide.title ? html`<h1 class="${className}">${inline(slide.title)}</h1>` : ''

// Per-zone wrappers. Only emitted when the slide opts into per-zone alignment
// (align.title or align.content set). Empty wrappers degrade gracefully if
// the slide has neither header nor title (we still emit the zone so the
// content-zone keeps a known sibling for the per-zone CSS rules).
export const titleZone = (
  slide: Slide,
  h: HorizontalAlign,
  v: VerticalAlign,
  titleClass = 'verso-title',
) =>
  html`
    <div class="verso-title-zone" data-h-title="${h}" data-v-title="${v}">
      ${headerBlock(slide)}
      ${slide.title ? html`<h1 class="${titleClass}">${inline(slide.title)}</h1>` : ''}
    </div>
  `

export const contentZone = (inner: unknown, h: HorizontalAlign, v: VerticalAlign) =>
  html`
    <div class="verso-content-zone" data-h-content="${h}" data-v-content="${v}">
      ${inner}
    </div>
  `

// Wrap a layout body with optional per-zone title/content wrappers. Layouts
// with both a title strip and a content area follow the same pattern; this
// collapses the boilerplate.
export const withZones = (
  layoutClass: string,
  slide: Slide,
  z: ReturnType<typeof resolveZoneAlign>,
  body: unknown,
): RenderResult => {
  if (z.perZone) {
    return html`
      <div class="${layoutClass} has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${titleZone(slide, z.title.horizontal, z.title.vertical)}
        ${contentZone(body, z.content.horizontal, z.content.vertical)}
      </div>
    `
  }
  return html`
    <div class="${layoutClass}" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
      ${headerBlock(slide)}
      ${titleBlock(slide)}
      ${body}
    </div>
  `
}

// --- Slots -----------------------------------------------------------------

/** Blocks of one slot. Empty when the slide leaves it out. */
export const slot = (ctx: LayoutContext, name: string): SlotBlock[] => ctx.slots[name] ?? []

export const renderBlock = ({ block, path }: SlotBlock, ctx: LayoutContext) =>
  ctx.block(block, path)

export const renderAll = (entries: readonly SlotBlock[], ctx: LayoutContext) =>
  entries.map((entry) => renderBlock(entry, ctx))

/** First image of a slot, for layouts that paint it themselves (backgrounds, portraits). */
export const slotImage = (ctx: LayoutContext, name: string): ImageBlock | undefined =>
  slot(ctx, name).find((e) => e.block.type === 'image')?.block as ImageBlock | undefined

export interface HeadingGroup {
  heading?: HeadingBlock
  body: SlotBlock[]
}

/** Split a slot into groups, each started by a heading block. */
export const groupByHeading = (entries: readonly SlotBlock[]): HeadingGroup[] => {
  const groups: HeadingGroup[] = []
  for (const entry of entries) {
    if (entry.block.type === 'heading') {
      groups.push({ heading: entry.block as HeadingBlock, body: [] })
    } else if (groups.length > 0) {
      groups[groups.length - 1]!.body.push(entry)
    } else {
      groups.push({ body: [entry] })
    }
  }
  return groups
}

// --- Legacy content mapping ------------------------------------------------
// Each returns the `toSlots` function of a layout's `legacyContent`.

type ToSlots = LegacyContentDef['toSlots']

const range = (start: number, end: number): number[] =>
  Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i)

const indicesExcept = (blocks: readonly ContentBlock[], excluded: number): number[] =>
  range(0, blocks.length).filter((i) => i !== excluded)

/** Every block goes to one slot. */
export const allInto =
  (name: string): ToSlots =>
  (blocks) => ({ [name]: range(0, blocks.length) })

/** Consecutive equal chunks, one per slot. Earlier slots take the remainder. */
export const splitEvenly =
  (...names: string[]): ToSlots =>
  (blocks) => {
    const size = Math.max(1, Math.ceil(blocks.length / names.length))
    return Object.fromEntries(
      names.map((name, i) => [name, range(i * size, Math.min((i + 1) * size, blocks.length))]),
    )
  }

/** The first block of `type` goes to `name`, everything else to `rest`. */
export const firstOfType =
  (type: string, name: string, rest: string): ToSlots =>
  (blocks) => {
    const index = blocks.findIndex((b) => b.type === type)
    return { [name]: index >= 0 ? [index] : [], [rest]: indicesExcept(blocks, index) }
  }

/** One block per named slot in order, then everything left over into `rest`. */
export const oneEach =
  (names: string[], rest?: string): ToSlots =>
  (blocks) => ({
    ...Object.fromEntries(names.map((name, i) => [name, i < blocks.length ? [i] : []])),
    ...(rest ? { [rest]: range(names.length, blocks.length) } : {}),
  })

/** One heading-led group per named slot. Groups beyond the last name are not shown. */
export const headingGroupEach =
  (...names: string[]): ToSlots =>
  (blocks) => {
    const groups: number[][] = []
    blocks.forEach((block, i) => {
      if (block.type === 'heading' || groups.length === 0) groups.push([i])
      else groups[groups.length - 1]!.push(i)
    })
    return Object.fromEntries(names.map((name, i) => [name, groups[i] ?? []]))
  }
