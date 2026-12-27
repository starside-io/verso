import { z } from 'zod'
import { BaseBlock } from './base.js'
import { ChartBlock } from './chart.js'
import { DriverTreeBlock } from './driver-tree.js'
import { GanttBlock } from './gantt.js'
import { TableCell } from './harvey.js'
import { MatrixBlock } from './matrix.js'
import { Tone, Variant } from './style.js'

// Phosphor icon weights. Declared up here because both IconBlock (below) and
// BulletItem (below) reference it.
export const ICON_WEIGHTS = ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'] as const
export type IconWeight = (typeof ICON_WEIGHTS)[number]

export const HeadingBlock = BaseBlock.extend({
  type: z.literal('heading'),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  text: z.string(),
})

export const TextBlock = BaseBlock.extend({
  type: z.literal('text'),
  text: z.string(),
})

// A bullets item is either a plain string OR an object that pairs the text
// with a leading Phosphor icon and/or nested children. The icon picks up
// `--color-primary` by default; override per-item with `iconTone`. The schema
// is recursive, but the renderer draws two levels (an item and its children)
// and ignores anything deeper. Backward compatible: `items: ["a", "b"]` still
// parses fine.
export type BulletItem =
  | string
  | {
      text: string
      icon?: string
      iconWeight?: IconWeight
      iconTone?: Tone
      children?: BulletItem[]
    }
export const BulletItem: z.ZodType<BulletItem> = z.lazy(() =>
  z.union([
    z.string(),
    z.object({
      text: z.string(),
      icon: z.string().optional(),
      iconWeight: z.enum(ICON_WEIGHTS).optional(),
      iconTone: Tone.optional(),
      children: z.array(BulletItem).optional(),
    }),
  ]),
)

export const BulletsBlock = BaseBlock.extend({
  type: z.literal('bullets'),
  items: z.array(BulletItem),
})

export const ImageBlock = BaseBlock.extend({
  type: z.literal('image'),
  src: z.string(),
  alt: z.string().optional(),
  caption: z.string().optional(),
})

export const QuoteBlock = BaseBlock.extend({
  type: z.literal('quote'),
  text: z.string(),
  attribution: z.string().optional(),
})

export const CodeBlock = BaseBlock.extend({
  type: z.literal('code'),
  language: z.string().optional(),
  source: z.string(),
})

export const CalloutBlock = BaseBlock.extend({
  type: z.literal('callout'),
  tone: z.enum(['info', 'warn', 'success', 'danger']).default('info'),
  text: z.string(),
})

export const AccentBarBlock = BaseBlock.extend({
  type: z.literal('accent-bar'),
  tone: Tone.optional(),
  size: z.enum(['thin', 'thick']).optional(),
  orientation: z.enum(['horizontal', 'vertical']).optional(),
})

export const BadgeBlock = BaseBlock.extend({
  type: z.literal('badge'),
  tone: Tone.optional(),
  variant: Variant.optional(),
  text: z.string(),
})

export const DividerBlock = BaseBlock.extend({
  type: z.literal('divider'),
  tone: Tone.optional(),
})

// Iframe embed (YouTube, CodeSandbox, Figma, etc.). Aspect controls the
// container ratio when set (default 16:9). `fallback_src` / `fallback_text`
// are shown in PDF export (print media) since iframes don't reliably
// rasterize in headless Chromium snapshots.
export const EmbedBlock = BaseBlock.extend({
  type: z.literal('embed'),
  src: z.string(),
  title: z.string().optional(),
  aspect: z.enum(['16:9', '4:3', '1:1', '21:9', 'auto']).optional(),
  fallback_src: z.string().optional(),
  fallback_text: z.string().optional(),
  allow: z.string().optional(),
})

// Phosphor icon block. `name` is the Phosphor icon id (kebab-case, e.g.
// "lightning", "check-circle"). `weight` picks one of Phosphor's six visual
// weights (defaults to regular). `tone` maps to the existing color cascade
// (--color-primary, --color-secondary, etc.) via CSS variables so themes
// drive the rendered color. `label` makes the icon focusable to assistive
// tech; omit for purely decorative use.
export const IconBlock = BaseBlock.extend({
  type: z.literal('icon'),
  name: z.string(),
  weight: z.enum(ICON_WEIGHTS).optional(),
  size: z.number().int().positive().optional(),
  tone: Tone.optional(),
  label: z.string().optional(),
})

// Data table. `columns` entries are a plain label or an object carrying an
// explicit alignment / CSS width. Columns that hold mostly numbers right-align
// on their own, so `align` is only needed to override that. The highlight
// indexes are zero-based; `highlight_rows` counts body rows, not the header.
// `total_row` styles the last entry of `rows` as a total.
export const TableColumn = z.union([
  z.string(),
  z.object({
    label: z.string(),
    align: z.enum(['left', 'center', 'right']).optional(),
    width: z.string().optional(),
  }),
])

export const TableBlock = BaseBlock.extend({
  type: z.literal('table'),
  columns: z.array(TableColumn),
  rows: z.array(z.array(TableCell)),
  caption: z.string().optional(),
  density: z.enum(['compact', 'normal']).optional(),
  highlight_rows: z.array(z.number().int().nonnegative()).optional(),
  highlight_columns: z.array(z.number().int().nonnegative()).optional(),
  total_row: z.boolean().optional(),
  zebra: z.boolean().optional(),
})

// Escape hatch: hand-written SVG. `source` must contain a complete <svg>
// element and is sanitized at render time. Use the theme CSS variables
// (`var(--color-primary)` etc.) for colors so the drawing follows the theme.
// `alt` is the accessible description. `width` / `height` are CSS lengths.
export const SvgBlock = BaseBlock.extend({
  type: z.literal('svg'),
  source: z.string(),
  alt: z.string().optional(),
  width: z.string().optional(),
  height: z.string().optional(),
})

// Escape hatch: hand-written HTML. `source` is sanitized at render time and
// `css` is scoped to this one block. Prefer a built-in block when one fits.
export const HtmlBlock = BaseBlock.extend({
  type: z.literal('html'),
  source: z.string(),
  css: z.string().optional(),
})

export const CustomBlock = BaseBlock.extend({
  type: z.string(),
}).passthrough()

export type HeadingBlock = z.infer<typeof HeadingBlock>
export type TextBlock = z.infer<typeof TextBlock>
export type BulletsBlock = z.infer<typeof BulletsBlock>
export type ImageBlock = z.infer<typeof ImageBlock>
export type QuoteBlock = z.infer<typeof QuoteBlock>
export type CodeBlock = z.infer<typeof CodeBlock>
export type CalloutBlock = z.infer<typeof CalloutBlock>
export type AccentBarBlock = z.infer<typeof AccentBarBlock>
export type BadgeBlock = z.infer<typeof BadgeBlock>
export type DividerBlock = z.infer<typeof DividerBlock>
export type EmbedBlock = z.infer<typeof EmbedBlock>
export type IconBlock = z.infer<typeof IconBlock>
export type TableColumn = z.infer<typeof TableColumn>
export type TableBlock = z.infer<typeof TableBlock>
export type SvgBlock = z.infer<typeof SvgBlock>
export type HtmlBlock = z.infer<typeof HtmlBlock>
export type CustomBlock = z.infer<typeof CustomBlock>

type BaseBlockShape = z.infer<typeof BaseBlock>

export interface CardBlock extends BaseBlockShape {
  type: 'card'
  tone?: Tone
  variant?: Variant
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** Optional header text rendered above content. Useful as a quick title
   *  without wrapping it in a heading block. */
  header?: string
  /** Optional Phosphor icon rendered next to the header (or above content if
   *  no header). Same lookup pipeline as the standalone IconBlock. */
  icon?: string
  iconWeight?: IconWeight
  iconTone?: Tone
  content: ContentBlock[]
}

export interface PanelBlock extends BaseBlockShape {
  type: 'panel'
  tone?: Tone
  variant?: Variant
  bleed?: 'left' | 'right' | 'top' | 'bottom' | 'all' | 'none'
  content: ContentBlock[]
}

export type ContentBlock =
  | HeadingBlock
  | TextBlock
  | BulletsBlock
  | ImageBlock
  | QuoteBlock
  | CodeBlock
  | CalloutBlock
  | AccentBarBlock
  | BadgeBlock
  | DividerBlock
  | EmbedBlock
  | IconBlock
  | CardBlock
  | PanelBlock
  | TableBlock
  | SvgBlock
  | HtmlBlock
  | ChartBlock
  | MatrixBlock
  | GanttBlock
  | DriverTreeBlock
  | CustomBlock

// Blocks with rules across fields. The CLI cannot check these against a plain
// object schema, so their problems surface while the slide is parsed.
const CHECKED_BLOCKS = new Map<unknown, z.ZodTypeAny>([
  ['chart', ChartBlock],
  ['gantt', GanttBlock],
])

/**
 * Report problems of a checked block that was already accepted by a looser
 * schema. The ContentBlock union ends in a passthrough custom block, so without
 * this an invalid chart (or a card holding one) would silently parse as an
 * unknown custom block.
 */
const reportCheckedBlocks = (block: { type: string }, ctx: z.RefinementCtx): void => {
  const visit = (value: unknown, path: (string | number)[]): void => {
    if (typeof value !== 'object' || value === null) return
    const { type, content } = value as { type?: unknown; content?: unknown }
    const schema = CHECKED_BLOCKS.get(type)
    if (schema) {
      const parsed = schema.safeParse(value)
      if (parsed.success) return
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ ...issue, path: [...path, ...issue.path] })
      }
    } else if ((type === 'card' || type === 'panel') && Array.isArray(content)) {
      content.forEach((child, i) => visit(child, [...path, 'content', i]))
    }
  }
  visit(block, [])
}

export const ContentBlock: z.ZodType<ContentBlock> = z.lazy(() =>
  z
    .union([
      HeadingBlock,
      TextBlock,
      BulletsBlock,
      ImageBlock,
      QuoteBlock,
      CodeBlock,
      CalloutBlock,
      AccentBarBlock,
      BadgeBlock,
      DividerBlock,
      EmbedBlock,
      IconBlock,
      CardBlock,
      PanelBlock,
      TableBlock,
      SvgBlock,
      HtmlBlock,
      ChartBlock,
      MatrixBlock,
      GanttBlock,
      DriverTreeBlock,
      CustomBlock,
    ])
    .superRefine(reportCheckedBlocks),
)

export const CardBlock: z.ZodType<CardBlock> = z.lazy(() =>
  BaseBlock.extend({
    type: z.literal('card'),
    tone: Tone.optional(),
    variant: Variant.optional(),
    padding: z.enum(['none', 'sm', 'md', 'lg']).optional(),
    header: z.string().optional(),
    icon: z.string().optional(),
    iconWeight: z.enum(ICON_WEIGHTS).optional(),
    iconTone: Tone.optional(),
    content: z.array(ContentBlock),
  }),
)

export const PanelBlock: z.ZodType<PanelBlock> = z.lazy(() =>
  BaseBlock.extend({
    type: z.literal('panel'),
    tone: Tone.optional(),
    variant: Variant.optional(),
    bleed: z.enum(['left', 'right', 'top', 'bottom', 'all', 'none']).optional(),
    content: z.array(ContentBlock),
  }),
)
