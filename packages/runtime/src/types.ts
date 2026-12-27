import type { BlockPath, ResolvedColors } from '@starside-io/verso-core'
import type { ContentBlock, Manifest, Slide, Theme } from '@starside-io/verso-schema'
import type { RawHtml } from './html.js'
import type { CanvasSize } from './stage.js'

export type RenderResult = RawHtml | string

export interface ComponentDef<P = unknown> {
  name: string
  render: (props: P, ctx: RenderContext) => RenderResult
}

export interface LayoutSlotDef {
  name: string
  /** What goes here and how it is displayed. Authors read this to fill the slot. */
  description: string
  /** Allowed block types. Omitted means any. */
  accepts?: string[]
  /** Minimum number of blocks. Default 0. */
  min?: number
  /** Maximum number of blocks. Omitted means unbounded. */
  max?: number
}

/**
 * Everything a tool or an author needs to know about a layout without reading
 * its render function. Validation, the editor's layout menu, the docs tables,
 * the gallery deck and catalog.json are all derived from this.
 */
export interface LayoutMeta {
  label: string
  category: string
  /** One sentence: what the slide looks like. */
  description: string
  /** One sentence: the content situation it fits. */
  whenToUse: string
  avoidWhen?: string
  usesTitle: boolean
  usesHeader: boolean
  slots: LayoutSlotDef[]
  /** Set when this layout is visually identical to another one. */
  aliasOf?: string
  /** A complete, valid slide JSON object that uses `slots`. */
  example: unknown
}

/**
 * How a layout reads slides that use the flat `content` array instead of
 * `slots`, and the rules such slides must satisfy to come out balanced.
 */
export interface LegacyContentDef {
  /** Assign blocks to slots by position. Returns slot name to indices into `blocks`. */
  toSlots: (blocks: readonly ContentBlock[]) => Record<string, number[]>
  minBlocks?: number
  /** Appended to the "needs at least N blocks" message, e.g. "one per column". */
  minBlocksHint?: string
  /** Block count must be a multiple of this (columns filled by equal split). */
  multipleOf?: number
  needsImage?: boolean
  /** Minimum number of top-level headings (layouts that split on headings). */
  minHeadings?: number
}

/** A slot block paired with its address, ready for `ctx.block(block, path)`. */
export interface SlotBlock {
  block: ContentBlock
  path: BlockPath
}

/** What a layout needs from the slide around it. */
export interface LayoutFrame {
  /** `false` keeps the deck footer off this layout (covers, dividers). */
  footer?: boolean
  /**
   * `emphasis` floods the slide with the theme's emphasis color and switches
   * the text to match; `image` sets light text for a picture background.
   */
  surface?: 'emphasis' | 'image'
  /** Remove the slide margins so the layout can paint edge to edge. */
  bleed?: boolean
}

export interface LayoutDef {
  name: string
  frame?: LayoutFrame
  meta?: LayoutMeta
  legacyContent?: LegacyContentDef
  render: (slide: Slide, ctx: LayoutContext) => RenderResult
}

export interface ThemeDef extends Theme {}

export interface RenderContext {
  pathId: string
  colors: ResolvedColors
  /** `typography.body` of the theme. Undefined means the bundled Inter. */
  bodyFont?: string
  /** Address of the block being rendered. Containers extend it: `[...currentPath, i]`. */
  currentPath?: BlockPath
  /** For a chart: what else on the slide its drawing has to line up with. */
  chart?: {
    /** The other charts of the slide. */
    peers: readonly ContentBlock[]
    /** The table right below has a column under every category and names it. */
    namedBelow: boolean
  }
  block: (block: ContentBlock, path?: BlockPath) => RenderResult
  component: <P>(component: ComponentDef<P>, props: P) => RenderResult
}

// One entry per item the deck outline should expose to layouts. Sections come
// from `SectionMarker`s in `slide_order`; slides come from path-filtered slide
// entries (`omit_from_agenda` ones removed). Layouts (e.g. `agenda`) consume
// this to auto-build a table of contents.
export interface DeckOutlineEntry {
  kind: 'slide' | 'section'
  /** Slide id for slide entries; section id for section entries. */
  id: string
  /** Display label: slide title/header/id for slides; section title for sections. */
  title: string
}

export interface LayoutContext extends RenderContext {
  /** Path-filtered top-level blocks as one list, whichever form the slide uses. */
  blocks: ContentBlock[]
  /**
   * Path-filtered blocks by slot name. Every slot declared in the layout's
   * `meta` is present, possibly empty. Filled from `slide.slots`, or from
   * `slide.content` through the layout's `legacyContent` mapping.
   */
  slots: Record<string, SlotBlock[]>
  /** Path-filtered outline of every slide and section in the deck, in order. */
  deckOutline: DeckOutlineEntry[]
}

export interface VersoConfig {
  themes?: ThemeDef[]
  layouts?: LayoutDef[]
  components?: ComponentDef<any>[]
}

export interface ResolvedRegistry {
  themes: Map<string, ThemeDef>
  layouts: Map<string, LayoutDef>
  components: Map<string, ComponentDef<any>>
}

export interface MountOptions {
  manifest: Manifest
  slides: Map<string, Slide> | Record<string, Slide>
  registry: ResolvedRegistry
  pathId?: string
  mode?: 'present' | 'speaker'
  debug?: boolean
  initialSlideId?: string
  /** Design canvas slides are laid out on. Default 1920x1080. */
  canvas?: CanvasSize
  /** Skip mounting the laser-pointer canvas. Set true when the viewer is
   *  embedded inside the editor preview so click-drag stays available for
   *  selecting blocks instead of painting a red trail. */
  disableLaser?: boolean
}
