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

## Inline formatting

Human-written text fields accept a small set of Markdown markers:

| Write | Get |
|-------|-----|
| `**bold**` | Bold |
| `*italic*` or `_italic_` | Italic |
| `` `code` `` | Inline code |
| `[label](https://example.com)` | Link |
| `~~old~~` | Strikethrough |
| `==key figure==` | Highlight in the theme accent color |
| `\*` | A literal `*`. A backslash escapes any punctuation. |
| A line break (`\n` in JSON) | A line break |

```json
{ "type": "text", "text": "Margin is up ==**2.1 pts**==, see the [full model](https://example.com/model)." }
```

It applies to: slide `title` and `header` in the built-in layouts, `heading` / `text` / `callout` / `badge` text, `bullets` items (nested ones too), `quote` text and attribution, `image` captions, `card` headers, and `table` cells, column labels and captions. It does not apply to `code` sources, `alt` text or other attributes. The agenda built from slide titles and the speaker view's next-slide title show them without the markers.

Notes:

- Everything else is escaped. HTML typed into a text field shows up as text. Use the [`html` block](#html) for markup.
- Links may be `http:`, `https:`, `mailto:`, relative, or `#hash`. Anything else is shown as plain text. Absolute links open in a new tab.
- Markers need text right next to them, so `2 * 3 * 4` and `snake_case_name` stay as they are.
- `{{variables}}` work inside markers. As the first part of a link target they need a fixed prefix: `[site](https://{{host}})` works, `[site]({{url}})` does not. Write `\\{{key}}` in JSON to show the braces literally.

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

An item can also be an object with an icon, children, or both. Two levels are drawn: the item and its `children`. Deeper levels are ignored.

```json
{
  "type": "bullets",
  "items": [
    "Plain item",
    {
      "text": "**Cost** falls in year two",
      "icon": "trend-down",
      "children": ["Licences: $1.2M less", "Support moves in house"]
    }
  ]
}
```

| Item prop | Notes |
|-----------|-------|
| `text` | Required. |
| `icon` / `iconWeight` / `iconTone` | Phosphor icon that replaces the default marker. |
| `children` | Nested items, strings or objects. |

### `quote`

```json
{
  "type": "quote",
  "text": "A short, punchy quote.",
  "attribution": "Author Name"
}
```

`attribution` is optional.

## Data

### `table`

```json
{
  "type": "table",
  "caption": "Revenue by region, USD m",
  "columns": [{ "label": "Region", "width": "30%" }, "FY24", "FY25", "Growth"],
  "rows": [
    ["Europe", "431", "448", "+3.9%"],
    ["Asia Pacific", "351", "407", "==+16.0%=="],
    ["Total", "782", "855", "+9.3%"]
  ],
  "highlight_rows": [1],
  "total_row": true
}
```

| Prop | Default | Notes |
|------|---------|-------|
| `columns` | required | A label, or `{ label, align, width }`. `align`: `left` / `center` / `right`. `width`: a CSS length such as `30%` or `240px`. |
| `rows` | required | Arrays of strings, one per row. Write numbers as strings, formatted the way they should read. Short rows are padded. |
| `caption` | undefined | Shown above the table. |
| `density` | `normal` | `compact` for smaller type and tighter rows. |
| `highlight_rows` / `highlight_columns` | undefined | Zero-based indexes. Rows are counted without the header. |
| `total_row` | `false` | Styles the last row as a total. |
| `zebra` | `false` | Light banding on every second row. |

Alignment is automatic: a column that holds mostly numbers is right-aligned, header included, and digits line up. The first column names the rows and stays left. Set `align` to override either.

A slide fits about 12 single-line rows at normal density and 20 at compact. Past that, split the table or cut rows.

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

## Custom markup

For visuals no built-in block covers. Reach for `table`, `card` and the layouts first: they follow theme and layout changes on their own, custom markup only does what you write.

**Use the theme CSS variables for every color.** Hard-coded colors break as soon as the deck switches theme or a slide overrides a color.

| Variable | Use |
|----------|-----|
| `var(--color-primary)` | Main brand color, headings, key marks. |
| `var(--color-secondary)` | Supporting color, connectors. |
| `var(--color-accent)` | The one thing to look at. |
| `var(--color-surface)` / `var(--color-muted)` | Quiet fills and lines. |
| `currentColor` | Text and neutral lines. Prefer it to `var(--color-foreground)`, which light themes leave undefined. |

Tints: `color-mix(in srgb, var(--color-primary) 12%, transparent)`.

### `svg`

```json
{
  "type": "svg",
  "alt": "Draft flows to review",
  "width": "70%",
  "source": "<svg viewBox=\"0 0 400 100\"><rect x=\"5\" y=\"20\" width=\"130\" height=\"60\" fill=\"none\" stroke=\"var(--color-primary)\"/><path d=\"M135 50H265\" stroke=\"var(--color-secondary)\"/><text x=\"70\" y=\"56\" text-anchor=\"middle\" fill=\"currentColor\">Draft</text></svg>"
}
```

| Prop | Notes |
|------|-------|
| `source` | Required. One complete `<svg>` element. Give it a `viewBox` so it scales. |
| `alt` | Description for screen readers. |
| `width` / `height` | CSS lengths, for example `70%` or `420px`. Default: the full width available. |

### `html`

```json
{
  "type": "html",
  "source": "<div class=\"kpi\"><b>+2.1 pts</b><span>price realisation</span></div>",
  "css": ".kpi { border-top: 3px solid var(--color-primary); padding-top: 1rem; } .kpi b { display: block; font-size: 4rem; color: var(--color-primary); }"
}
```

`css` applies to this block only. Every selector is prefixed with a class unique to the block, so short names such as `.kpi` are safe. `:root`, `html` and `body` refer to the block itself. `@media`, `@container` and `@keyframes` work, other at-rules and nested rules are dropped, and so are `{{variables}}`.

### What is removed

`svg` and `html` sources go through an allowlist when the slide renders:

- Scripts, iframes, objects, embeds, `<link>`, `<meta>`, `<base>`, forms and form controls, media players, and SVG animation elements.
- Every `on*` handler, `data-*` attributes, and anything else not on the list.
- URLs that are not `http(s)`, `mailto:` (links only), relative, or `data:image` (images only). `<use>` and gradients can only point inside the same document.
- `@import`, `expression()`, script URLs, and any CSS value with unbalanced quotes or brackets.

A `<style>` element inside the source is kept and scoped the same way as `css`. Ids are prefixed per block, so two drawings can both use `id="arrow"`. Unknown tags are removed but their text stays.

The filter stops code from running. It does not judge the content: markup can still load remote images, link anywhere, or cover the slide with `position: fixed`. Review blocks from people you do not trust.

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
