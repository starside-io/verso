# Layouts

A **layout** receives a `slide` and a `LayoutContext` and returns the slide's inner HTML. Verso ships 36 built-ins grouped by purpose. You can also write your own in `verso.config.ts` (or scaffolded with `verso new layout`).

## How layouts pick content

The runtime calls `layout.render(slide, ctx)` once per slide. `ctx.blocks` is a flattened array of every block from `slide.content`, already filtered by the active path. The layout decides:

- Which blocks go where (left column, hero area, footer).
- What special blocks the slide expects (e.g. `image-right` looks for the first `image` block; `agenda` falls back to bullet items).

Layouts never mutate the slide. They consume `ctx.blocks` and emit HTML.

## The 36 built-ins

Grouped by purpose. Each one expects certain block shapes; if they're missing, the schema validator rejects the slide at parse time with an actionable error (see [Layout-aware schema validation](#layout-aware-schema-validation) at the bottom).

### Core

| Layout | Expects | Use for |
|--------|---------|---------|
| `content` | Any blocks | Default. Stacks blocks vertically. |
| `two-col` | Multiple of 2 blocks | Splits content roughly in half across two columns. |
| `three-col` | Multiple of 3 blocks | Three equal columns. |
| `image-left` | One `image` block + others | Image on the left, rest fills the right. |
| `image-right` | One `image` block + others | Mirror of `image-left`. |
| `hero` | A `heading` + an `image` | Big heading, large image, optional supporting text. |
| `full-image` | One `image` | Image bleeds to slide edges; text overlays on top. |

### Openers and closers

| Layout | Expects | Use for |
|--------|---------|---------|
| `cover` | Slide `title` + optional `header` | First slide. Centered, big type. |
| `section` | Slide `title` | Visual divider between sections. |
| `closing` | Slide `title` + optional contact text | Last slide. Thanks, Questions, etc. |
| `author` | A `heading` + an `image` | Author bio: portrait + name + role. |
| `chapter` | Slide `title` (+ optional intro paragraph) | Book-style chapter divider. Heavier than `section`. |
| `title-band` | Slide title + body blocks | Full-width colored title bar at top, body below. |
| `title-only` | Just the slide title | Empty canvas with one centered title. |
| `callout-banner` | Slide title + first block as banner body | Single attention-grabbing message. |

### Structured

| Layout | Expects | Use for |
|--------|---------|---------|
| `agenda` | `bullets` (or `heading` blocks, or nothing) | Auto-builds from the deck outline when empty. See [agenda fallback rules](#agenda-auto-build). |
| `compare` | Two `card` blocks side by side | A vs B comparison. |
| `stats` | Several `card` blocks, often with big numbers | Metric tiles. |
| `big-number` | One `heading` (the number) + a `text` (context) | One huge number, one short label. |
| `quote` | A `quote` block | Big quote, optional attribution. |
| `timeline` | A `bullets` block | Renders as horizontal timeline. |
| `roadmap` | 2+ blocks, each becomes a quarter / milestone column | Quarterly product roadmap with Q1 / Q2 / Q3 / Q4 columns. |
| `q-and-a` | 2 blocks (Q text + A text), more optional | FAQ slide, panel Q&A, anticipated audience questions. |

### Asymmetric splits

PowerPoint-style 1/3 + 2/3 splits. Multiple of 2 top-level blocks; halves are sliced by midpoint.

| Layout | Split | Use for |
|--------|-------|---------|
| `one-third-left` | 1/3 left + 2/3 right | Label / sidebar on the left, main content on the right. |
| `one-third-right` | 2/3 left + 1/3 right | Main content on the left, sidebar / callout on the right. |
| `two-thirds-left` | 2/3 left + 1/3 right (alt name) | Same as `one-third-right`. |
| `two-thirds-right` | 1/3 left + 2/3 right (alt name) | Same as `one-third-left`. |
| `split-vertical` | Top half + bottom half (full-width) | Two parallel concepts stacked vertically. |

### Grids

| Layout | Expects | Use for |
|--------|---------|---------|
| `quad` | Exactly 4 blocks | Generic 2x2 grid: four categories, features, pillars. |
| `swot` | Exactly 4 blocks | Strengths / Weaknesses / Opportunities / Threats. Labels auto-generated. |
| `icon-grid` | 3+ blocks (auto-flows 2x2, 3x2, 4x2) | Feature list with icons; product highlights; capability tiles. |
| `kpi-band` | 1+ `card` blocks (KPIs) + optional supporting content | Dashboard view: small KPI cards on top, narrative below. |
| `bento` | 3+ blocks (first cell spans larger) | Magazine / dashboard look with one hero cell + smaller cells. |

### Image-driven

| Layout | Expects | Use for |
|--------|---------|---------|
| `picture-fill` | One `image` block + slide title (+ optional supporting blocks) | Background image with title overlay; pitch-deck cover. |
| `picture-with-caption` | One `image` + 1+ caption blocks | Product shot + long-form caption side by side. Type-prominent caption, not block-stack. |

### Flow

| Layout | Expects | Use for |
|--------|---------|---------|
| `process` | 2+ blocks, each becomes a step | Numbered process steps left-to-right with chevron connectors. |

## Slide-level fields a layout can read

Every layout has access to:

- `slide.title` and `slide.header` (rendered by helper functions `titleBlock(slide)` and `headerBlock(slide)`)
- `slide.align` for per-slide horizontal/vertical alignment (flat or per-zone form)
- `slide.transition` (the runtime stamps the class; layouts don't need to do anything)
- `slide.notes`, `slide.annotation` (consumed by speaker mode, not the layout)
- `slide.omit_from_agenda` (read by the agenda layout's fallback builder, not the slide's own layout)

### Per-zone alignment

Multi-zone layouts (`content`, `two-col`, `three-col`, `image-left`, `image-right`, `hero`, `agenda`, `compare`, `stats`, `big-number`, `timeline`, `author`, and all new structured / grid / asymmetric layouts) support separate alignment for the title strip and content body:

```json
"align": {
  "title":   { "horizontal": "left",   "vertical": "top"    },
  "content": { "horizontal": "center", "vertical": "middle" }
}
```

The flat form (`{"horizontal": ..., "vertical": ...}`) still works as a back-compat shortcut applied to both zones. Single-zone layouts (`cover`, `section`, `closing`, `quote`, `full-image`, `title-only`) ignore the nested form.

## Agenda auto-build

The `agenda` layout falls back through three tiers:

1. **A manual `bullets` block** on the slide. Wins if present.
2. **`heading` blocks** on the slide. Their text becomes the list.
3. **The deck outline** from `ctx.deckOutline`: section markers if any exist, otherwise every path-filtered slide title.

Slide titles in the auto fallback skip any slide with `omit_from_agenda: true` (use this for cover, the agenda slide itself, closing slides).

Item count drives density: `≤ 8` items render in one column, `9-20` in two, `> 20` in three with smaller type.

## Layout-aware schema validation

`Slide.parse` enforces minimum block counts per layout. The schema rejects unbalanced slides at load time with an error naming the slide id, the layout, and what's missing.

| Layout | Requirement |
|--------|-------------|
| `two-col` | `content.length` must be a multiple of 2. |
| `three-col` | `content.length` must be a multiple of 3. |
| `image-left`, `image-right` | At least one block of type `image`. |
| `compare` | At least two top-level `heading` groups (one per side). |
| `one-third-left`, `one-third-right`, `two-thirds-left`, `two-thirds-right` | Multiple of 2 blocks. |
| `split-vertical` | Multiple of 2 blocks (one per half). |
| `quad`, `swot` | Exactly 4 blocks. |
| `icon-grid` | At least 3 blocks. |
| `bento` | At least 3 blocks. |
| `picture-fill` | At least one block of type `image`. |
| `picture-with-caption` | At least one `image` block + at least one caption block. |
| `q-and-a` | At least 2 blocks (the Q and the A). |
| `process` | At least 2 step blocks. |
| `roadmap` | At least 2 blocks. |
| `callout-banner` | At least 1 block. |
| `kpi-band` | At least 1 block. |
| Others | Unconstrained. |

If a slide refuses to parse, restructure the content or pick a different layout (`content` doesn't enforce anything).

## Custom layouts

A layout is an object with a `name` and a `render` function. Example:

```ts
import { defineLayout, html } from '@starside-io/verso-runtime'

export const splitThirds = defineLayout({
  name: 'split-thirds',
  render: (slide, ctx) => {
    const [first, ...rest] = ctx.blocks
    return html`
      <div class="layout-split-thirds">
        <div class="left">${first ? ctx.block(first) : ''}</div>
        <div class="right">${rest.map((b, i) => ctx.block(b, [i + 1]))}</div>
      </div>
    `
  },
})
```

Register it in `verso.config.ts`:

```ts
import { splitThirds } from './layouts/split-thirds'

export default {
  layouts: [splitThirds],
}
```

Then any slide can use it:

```json
{ "id": "intro", "layout": "split-thirds", "content": [ ... ] }
```

### What `ctx` gives you

```ts
interface LayoutContext {
  pathId: string                 // The active path id
  colors: ResolvedColors         // Resolved color roles for this slide
  blocks: ContentBlock[]         // Path-filtered, flattened
  deckOutline: DeckOutlineEntry[] // Whole-deck outline (section markers + slide titles)
  block: (b, path?) => HTML      // Render a single block
  component: (c, props) => HTML  // Render a non-block custom component
}
```

`ctx.block(b)` is what you call to render a child block. The runtime takes care of wrapping it in a `.verso-block` div with the right CSS variables.

## CSS conventions

Built-in layouts target classes like `.layout-content`, `.layout-bento`, etc. Your CSS should:

- Reference CSS variables (`var(--color-primary)`, `var(--color-classic)`) rather than hex literals, so themes propagate.
- Avoid `position: absolute` for primary content; the slide section is a flex column, layouts flow within it.
- Set `flex: 1` on internal columns so they stretch to fill the slide height.

See `packages/layouts/src/styles.css` for the full set of built-in styles.
