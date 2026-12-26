# Blocks

Every entry in a slide's `content` array is a **block**. Each block has a `type` field and type-specific props. The runtime looks up a component by `type` in its registry and calls its `render()` function.

This page documents every built-in block. To register your own, see [Custom blocks](#custom-blocks) at the bottom.

## Common fields

Every block shares these optional fields:

| Field | Type | Notes |
|-------|------|-------|
| `id` | `string` | Stable id. Optional. The editor doesn't require it. |
| `path_include` | `string[]` | Only render in these paths. |
| `path_exclude` | `string[]` | Skip in these paths. |
| `style_overrides` | object | Block-level color overrides. See [themes.md](./themes.md). |
| `align` | `{ horizontal, vertical }` | Per-block alignment override. Most layouts ignore it; some (cards) use it. |

## Text blocks

### `heading`

```json
{ "type": "heading", "level": 2, "text": "Section title" }
```

| Prop | Default | Notes |
|------|---------|-------|
| `level` | `2` | `1`, `2`, or `3`. Renders as `<h1>`/`<h2>`/`<h3>`. |
| `text` | required | The heading text. |

### `text`

```json
{ "type": "text", "text": "Plain paragraph." }
```

### `bullets`

```json
{ "type": "bullets", "items": ["First", "Second", "Third"] }
```

### `quote`

```json
{
  "type": "quote",
  "text": "A short, punchy quote.",
  "attribution": "Author Name"
}
```

`attribution` is optional.

## Media blocks

### `image`

```json
{
  "type": "image",
  "src": "assets/hero.png",
  "alt": "Hero illustration",
  "caption": "Optional caption"
}
```

| Prop | Default | Notes |
|------|---------|-------|
| `src` | required | URL or project-relative path. Editor uploads land in `assets/`. |
| `alt` | `""` | Accessibility text. The editor's lint warns when missing. |
| `caption` | undefined | Rendered as `<figcaption>` below the image. |

### `code`

```json
{
  "type": "code",
  "language": "ts",
  "source": "const verso = 'hello'"
}
```

`language` populates `data-language` on the `<pre>`; the built-in components don't ship a syntax highlighter (drop in Shiki or Prism via a `verso.config.ts` custom component if you need one).

### `embed`

Iframe (YouTube, CodeSandbox, Figma, etc) with a PDF-safe fallback. See [embed.md](./features/embed.md).

```json
{
  "type": "embed",
  "src": "https://www.youtube.com/embed/dQw4w9WgXcQ",
  "title": "Demo video",
  "aspect": "16:9",
  "fallback_text": "Open the deck online to play this video."
}
```

## Charts

### `chart`

Consulting-style charts drawn as inline SVG at render time. There is no client JavaScript and no dependency, so a chart looks the same in the viewer, PDF, HTML and PNG exports. All colors come from the theme, including any `style_overrides`.

```json
{
  "type": "chart",
  "kind": "column",
  "categories": ["2023", "2024", "2025"],
  "series": [{ "name": "Revenue", "values": [58, 79, 121] }],
  "unit": "$M",
  "highlight": { "category": "2025" },
  "annotations": [{ "category": "2025", "text": "+53% in one year" }],
  "source": "Company filings, 2025"
}
```

#### Which chart for which message

Write the slide title first, as a full sentence that states the conclusion. The verb usually picks the chart.

| The title says | Use | Notes |
|----------------|-----|-------|
| A is bigger than B | `bar` | Best with long labels. Add `"sort": "desc"` unless the order means something. |
| It grew, it fell (few periods) | `column` | Up to about 12 periods, then switch to `line`. |
| It grew, it fell (many periods, or several series) | `line` | Keep to 5 series and highlight the one the title is about. |
| Volume built up over time | `area` | Several series are stacked. |
| The mix changed | `stacked-column` | Put the most important series first, it sits on the baseline. |
| The mix differs between groups | `stacked-bar` | Use percentages that add up to 100. |
| One part dominates the whole | `donut` | Up to 6 slices, the rest folds into "Other". |
| This is how we got from X to Y | `waterfall` | Totals are checked against the steps. |
| These two things move together | `scatter` | Name both axes. |

Four habits make the difference:

- **One message, one highlight.** `highlight` paints the subject in the primary color and turns everything else grey.
- **Leave out the chart title** when the slide title already says it. Use `title` when two charts share a slide.
- **Keep direct labels on.** The value axis disappears when every mark is labelled, because it would say the same thing twice.
- **Always give a `source`.**

#### Fields

| Field | Default | Notes |
|-------|---------|-------|
| `kind` | required | `bar`, `column`, `stacked-bar`, `stacked-column`, `line`, `area`, `donut`, `waterfall`, `scatter`. |
| `categories` | required | One label per value. Not used by `scatter`. |
| `series` | required | `{ name, values, tone? }`. One value per category, `null` for missing data. `tone` pins a color: `primary`, `secondary`, `accent`, `muted`, `surface`. |
| `points` | | `scatter` only: `{ x, y, label?, size? }`. `size` turns points into bubbles. |
| `totals` | | `waterfall` only: indexes of columns that are absolute totals. |
| `unit` | | `"$M"`, `"%"`, `"users"`, or `{ "prefix": "$", "suffix": "M", "decimals": 1 }`. |
| `value_labels` | `true` | Labels on the marks. They shrink, move or drop out rather than overlap. |
| `highlight` | | `{ "category": "2025" }` or `{ "series": "Cloud" }`. Both accept a list. For `scatter`, `category` is a point label. |
| `annotations` | | `[{ "category": "2025", "text": "+53%" }]`. Not available on `donut`. |
| `legend` | `auto` | `auto` names series next to their marks where possible. Also `none`, `top`, `right`. |
| `sort` | `none` | `asc` or `desc`, by value or stack total. Bars, columns and donuts only. |
| `y_axis` | | `{ min, max, show, gridlines, label, unit }`. The value axis, horizontal on `bar` charts. `label` is drawn on `scatter` only. |
| `x_axis` | | Same shape, `scatter` only. |
| `aspect` | | `16:9`, `4:3`, `1:1`, `21:9`. Leave it out and the chart picks a shape for the space it gets. `4:3` works well for two charts side by side. |
| `title`, `source` | | Small heading above, source line below. |

Mistakes fail validation with a readable message: a series with the wrong number of values, a highlight that does not exist, a bar chart that does not start at zero, a waterfall that does not add up.

#### Examples

Comparison with long labels:

```json
{
  "type": "chart",
  "kind": "bar",
  "categories": ["Slow or confusing onboarding", "Missing integrations", "Price increase at renewal"],
  "series": [{ "name": "Share of churned accounts", "values": [38, 21, 17] }],
  "unit": "%",
  "highlight": { "category": "Slow or confusing onboarding" }
}
```

Trend with one series in focus:

```json
{
  "type": "chart",
  "kind": "line",
  "categories": ["2021", "2022", "2023", "2024", "2025"],
  "series": [
    { "name": "Cloud", "values": [27, 36, 45, 54, 63] },
    { "name": "On-premise", "values": [57, 48, 39, 31, 24] }
  ],
  "unit": "%",
  "highlight": { "series": "Cloud" }
}
```

Volume over time:

```json
{
  "type": "chart",
  "kind": "area",
  "categories": ["Q1", "Q2", "Q3", "Q4"],
  "series": [{ "name": "Orders per day", "values": [8200, 9100, 14100, 18600] }]
}
```

Composition over time:

```json
{
  "type": "chart",
  "kind": "stacked-column",
  "categories": ["2023", "2024", "2025"],
  "series": [
    { "name": "Subscriptions", "values": [29, 48, 81] },
    { "name": "Services", "values": [18, 20, 26] }
  ],
  "unit": "$M"
}
```

Composition by group:

```json
{
  "type": "chart",
  "kind": "stacked-bar",
  "categories": ["Enterprise", "Small business"],
  "series": [
    { "name": "Multi-year", "values": [58, 12] },
    { "name": "Annual", "values": [33, 39] },
    { "name": "Monthly", "values": [9, 49] }
  ],
  "unit": "%"
}
```

Share of a whole:

```json
{
  "type": "chart",
  "kind": "donut",
  "categories": ["Direct sales", "Partners", "Marketplace"],
  "series": [{ "name": "Revenue by channel", "values": [54, 31, 15] }],
  "unit": "%",
  "highlight": { "category": "Direct sales" }
}
```

Bridge. Values are changes, `totals` marks the opening column, and `"total"` shows the running total:

```json
{
  "type": "chart",
  "kind": "waterfall",
  "categories": ["EBITDA 2024", "Volume", "Pricing", "Input costs", "EBITDA 2025"],
  "series": [{ "name": "EBITDA", "values": [64, 18, 14, -21, "total"] }],
  "totals": [0],
  "unit": "$M"
}
```

Relationship:

```json
{
  "type": "chart",
  "kind": "scatter",
  "points": [
    { "x": 21, "y": 24, "size": 110, "label": "India" },
    { "x": 4, "y": 11, "size": 120, "label": "Germany" }
  ],
  "x_axis": { "label": "Revenue growth", "unit": "%" },
  "y_axis": { "label": "Operating margin", "unit": "%" },
  "highlight": { "category": "India" }
}
```

The `examples/charts` deck shows every kind on a full slide.

## Containers (recursive)

Containers wrap other blocks. Their `content` array follows the same shape as `slide.content`, so blocks can nest arbitrarily deep.

### `card`

```json
{
  "type": "card",
  "tone": "surface",
  "variant": "soft",
  "padding": "md",
  "content": [
    { "type": "heading", "level": 3, "text": "Card title" },
    { "type": "text", "text": "Card body." }
  ]
}
```

| Prop | Values | Notes |
|------|--------|-------|
| `tone` | `primary` / `secondary` / `accent` / `muted` / `surface` | Color role. Default: `surface`. |
| `variant` | `soft` / `solid` / `outline` | Default: `soft`. |
| `padding` | `none` / `sm` / `md` / `lg` | Default: `md`. |

### `panel`

Same shape as `card`, but a different visual: typically wider, can `bleed` past the slide's content area.

```json
{
  "type": "panel",
  "tone": "primary",
  "bleed": "all",
  "content": [
    { "type": "text", "text": "Panel content extends edge-to-edge." }
  ]
}
```

| Prop | Values | Notes |
|------|--------|-------|
| `tone` / `variant` | Same as `card` | |
| `bleed` | `left` / `right` / `top` / `bottom` / `all` / `none` | Which sides escape the slide padding. Default: `none`. |

## Decoration

Small visual elements. They have a `tone` for color but no `content`.

### `callout`

```json
{ "type": "callout", "tone": "info", "text": "Heads up." }
```

`tone`: `info` / `warn` / `success` / `danger`. Default: `info`.

### `badge`

```json
{ "type": "badge", "tone": "accent", "variant": "soft", "text": "New" }
```

Same `tone` + `variant` as cards. Renders inline-ish.

### `accent-bar`

Small colored bar. Often used as a visual divider above a heading.

```json
{ "type": "accent-bar", "tone": "accent", "size": "thick", "orientation": "horizontal" }
```

| Prop | Values |
|------|--------|
| `tone` | Same as cards. |
| `size` | `thin` / `thick`. |
| `orientation` | `horizontal` / `vertical`. |

### `divider`

```json
{ "type": "divider", "tone": "muted" }
```

A thin horizontal rule.

## Custom blocks

Register a component in `verso.config.ts`:

```ts
import { defineComponent, html } from '@starside-io/verso-runtime'

export default {
  components: [
    defineComponent({
      name: 'metric',
      render: (props: { label: string; value: string }) =>
        html`<div class="metric"><span class="value">${props.value}</span><span class="label">${props.label}</span></div>`,
    }),
  ],
}
```

In a slide:

```json
{ "type": "metric", "label": "Customers", "value": "12,431" }
```

The schema's `custom` type is a passthrough, so any unknown `type` is forwarded to your component as-is. If no component is registered for that type, the runtime renders an empty placeholder div.

## Variable interpolation

Any text field can reference deck-level variables as `{{key}}`:

```json
{ "type": "text", "text": "Prepared by {{author}} on {{date}}." }
```

See [variables.md](./features/variables.md) for the full list of built-in keys and how to declare custom ones.
