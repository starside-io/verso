import {
  type LayoutContext,
  type LegacyContentDef,
  type RenderResult,
  type SlotBlock,
  figureChars,
  html,
  inline,
  raw,
} from '@starside-io/verso-runtime'
import {
  type Align,
  type CardBlock,
  type ContentBlock,
  type HeadingBlock,
  type HorizontalAlign,
  type ImageBlock,
  type PanelBlock,
  type Slide,
  type VerticalAlign,
  resolveZoneAlign,
} from '@starside-io/verso-schema'

// Helpers shared by the built-in layouts: the slide frame, slot
// rendering, and the positional rules that map legacy `content` to slots.

// --- Alignment -------------------------------------------------------------

interface AlignDefaults {
  horizontal: HorizontalAlign
  vertical: VerticalAlign
}

/** Alignment of a layout with a single zone: the title moves with everything else. */
export const resolveAlign = (
  override: Align | undefined,
  defaults: AlignDefaults,
): { h: HorizontalAlign; v: VerticalAlign } => {
  const { content } = resolveZoneAlign(override, defaults)
  return { h: content.horizontal, v: content.vertical }
}

// --- Title and frame -------------------------------------------------------

export const headerBlock = (slide: Slide) =>
  slide.header ? html`<div class="verso-kicker">${inline(slide.header)}</div>` : ''

export const titleBlock = (slide: Slide, className = 'verso-title') =>
  slide.title ? html`<h1 class="${className}">${inline(slide.title)}</h1>` : ''

/**
 * The frame every titled layout shares: kicker and title in a fixed place at the
 * top left, content in the space below. Titles stay put whatever the content
 * does, unless the slide aligns them itself.
 *
 * In `groupable` layouts, `align.vertical` middle or bottom moves title and
 * content as one group (`data-group`). Grids fill the height, so there it only
 * places what is inside the cells.
 */
export const frame = (
  name: string,
  slide: Slide,
  body: unknown,
  { groupable, ...defaults }: Partial<AlignDefaults> & { groupable?: boolean } = {},
): RenderResult => {
  const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top', ...defaults })
  const titleH = slide.align?.title?.horizontal ?? slide.align?.horizontal ?? 'left'
  const flat = z.perZone ? undefined : slide.align?.vertical
  // An explicit "top" holds the content there however little there is of it.
  const pinned = (slide.align?.content?.vertical ?? slide.align?.vertical) === 'top'
  const grouped = groupable && (flat === 'middle' || flat === 'bottom')
  return html`
    <div class="verso-layout layout-${name}" data-h="${z.content.horizontal}" data-v="${z.content.vertical}"${grouped ? raw(' data-group') : ''}>
      ${
        slide.header || slide.title
          ? html`<header class="verso-title-zone" data-h-title="${titleH}">${headerBlock(slide)}${titleBlock(slide)}</header>`
          : ''
      }
      <div class="verso-content-zone" data-h-content="${z.content.horizontal}" data-v-content="${z.content.vertical}"${pinned ? raw(' data-pinned') : ''}>${body}</div>
    </div>
  `
}

/**
 * Root of a layout that places its own title (covers, dividers, pictures). With
 * `balance` the runtime moves a short body towards the middle.
 */
export const statement = (
  name: string,
  slide: Slide,
  body: unknown,
  { balance, ...defaults }: Partial<AlignDefaults> & { balance?: boolean } = {},
): RenderResult => {
  const balanced = balance && !slide.align?.vertical && !slide.align?.content?.vertical
  const { h, v } = resolveAlign(slide.align, {
    horizontal: 'left',
    vertical: 'middle',
    ...defaults,
  })
  return html`<div class="verso-layout verso-statement layout-${name}" data-h="${h}" data-v="${v}"${balanced ? raw(' data-balance') : ''}>${body}</div>`
}

/** Ornament for a flooded opening or closing slide: two bands and a rule. */
export const ornament = () => html`<div class="verso-ornament" aria-hidden="true"></div>`

/** A vertical run of blocks with even spacing. Nothing at all when it is empty. */
export const flow = (entries: readonly SlotBlock[], ctx: LayoutContext, className = '') =>
  entries.length > 0
    ? html`<div class="verso-flow${className ? ` ${className}` : ''}">${renderAll(entries, ctx)}</div>`
    : ''

/** A grid column holding one slot. Rendered even when empty, to keep its place. */
export const column = (entries: readonly SlotBlock[], ctx: LayoutContext, className = '') =>
  html`<div class="verso-col${className ? ` ${className}` : ''}"><div class="verso-flow verso-fill">${renderAll(entries, ctx)}</div></div>`

const PROSE = new Set(['text', 'heading', 'icon', 'badge', 'accent-bar', 'divider'])

/** Nothing but words: no lists, tables, charts or pictures that use up height. */
export const isProse = (blocks: readonly ContentBlock[]): boolean =>
  blocks.every((b) => PROSE.has(b.type))

/** Parts of a cell that a `.verso-level` row lines up with its neighbours. */
export const partCount = (block: ContentBlock): number => {
  if (block.type !== 'card' && block.type !== 'panel') return 1
  const { header, icon, content } = block as CardBlock
  return (header || icon ? 1 : 0) + content.length
}

/** Width in characters of the figure that leads a card: its first heading, else its first text. */
export const leadFigureChars = (block: ContentBlock): number => {
  const content = (block as Partial<CardBlock>).content ?? []
  const lead = content.find((b) => b.type === 'heading') ?? content.find((b) => b.type === 'text')
  return figureChars((lead as { text?: string } | undefined)?.text)
}

const isProseCard = (entries: readonly SlotBlock[]): boolean => {
  const block = entries.length === 1 ? entries[0]?.block : undefined
  return (
    (block?.type === 'card' || block?.type === 'panel') &&
    isProse((block as CardBlock | PanelBlock).content)
  )
}

/**
 * Equal columns, one per slot. Where each holds one card of prose the row is a
 * band (`data-band`): one object, which the runtime places near mid height.
 */
export const columns = (names: readonly string[], ctx: LayoutContext) =>
  html`<div class="verso-cols"${names.every((n) => isProseCard(slot(ctx, n))) ? raw(' data-band') : ''}>${names.map(
    (n) => column(slot(ctx, n), ctx),
  )}</div>`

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
