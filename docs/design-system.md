# Design system

How slides get their size, type, spacing and color. Read this before writing a custom layout, a project `styles.css` or an `html` block.

## The canvas

Every slide is laid out on a fixed canvas and never reflows. The window only decides how large the finished picture is drawn.

| `--size` | Canvas |
|----------|--------|
| `16:9` (default) | 1920x1080 |
| `4:3` | 1440x1080 |
| `letter` | 1632x1056 |
| `a4` | 1684x1191 |

The viewer always uses 16:9. A **stage** scales the canvas to its viewport: present mode, both slides in speaker mode, the editor preview and the HTML export share the same stage code (`packages/runtime/src/stage.ts`), so what you see while authoring is what you export. The bars around the slide take the deck background color.

Write CSS in `px` at canvas size. Do not use `vw`, `vh` or `rem`: they depend on the window.

The frame of a slide:

| Token | Value | |
|-------|-------|---|
| `--margin-x` | 96px | Left and right margin. Everything aligns to it. |
| `--margin-top` | 72px | The kicker, or the title when there is no kicker, starts here. |
| `--margin-bottom` | 100px | Holds the footer and the watermark. Content stops above it. |
| `--title-gap` | 48px | Between the title and the content. |

That leaves a content area 1728px wide. Below a kicker and a one-line title it is about 760px high, below a two-line title about 700px.

## Tokens

Set as CSS custom properties on `.verso-slide`. The values below are for a slide of normal density that fits.

### Type

| Token | Size | Used for |
|-------|------|----------|
| `--fs-figure` | 136px | Headline figures (`stats` scales it down with the number of cells) |
| `--fs-display` | 108px | Display type. Covers and dividers use 92 to 124px of their own. |
| `--fs-headline` | 76px | KPI values, banner titles, names |
| `--fs-title` | 52px | Slide title. Never below 40px. |
| `--fs-h2` | 40px | Heading, level 1 and 2 |
| `--fs-h3` | 34px | Heading, level 3; card headers |
| `--fs-lead` | 36px | Opening paragraph |
| `--fs-body` | 30px | Text and bullets. Never below 20px. |
| `--fs-small` | 26px | Text inside cards. Never below 18px. |
| `--fs-kicker` | 21px | Kicker. Never below 18px. |
| `--fs-caption` | 20px | Captions, source line, badges. Never below 18px. |

Line heights: `--lh-display` 1.04, `--lh-title` 1.17, `--lh-heading` 1.24, `--lh-body` 1.42. Weights: `--fw-body` 400, `--fw-medium` 500, `--fw-heading` 620, `--fw-strong` 650. Tracking: `--tracking-display`, `--tracking-title`, `--tracking-figure`, `--tracking-kicker`. Families: `--font-heading`, `--font-body`, `--font-mono`.

A one-line title holds roughly 65 characters. Titles balance over two lines when they are longer.

### Space and shape

| Token | Value | | Token | Value |
|-------|-------|-|-------|-------|
| `--space-1` | 8px | | `--grid-gap` | 64px, between columns |
| `--space-2` | 16px | | `--tile-gap` | 28px, between cards and tiles |
| `--space-3` | 24px | | `--tile-pad` | 40px, inside cards and tiles |
| `--space-4` | 32px | | `--row-max` | 148px, tallest a list row grows. Lists under five items get `--row-bonus` more per missing item. |
| `--space-5` | 48px | | `--measure` | 1320px, longest line of text |
| `--space-6` | 64px | | `--radius` | 8px, or the theme's `radius` |
| `--space-7` | 96px | | `--rule`, `--rule-strong` | 1px, 3px |

`--shadow` is available for custom layouts. Built-in layouts do not use it.

### Color

Themes declare up to eight roles (see [Themes](./themes.md)). These are derived from them, and every one is defined on every theme:

| Token | Meaning |
|-------|---------|
| `--color-primary`, `--color-secondary`, `--color-accent`, `--color-surface`, `--color-muted`, `--color-classic`, `--color-background`, `--color-foreground` | The roles. Use the brand colors for fills and rules. |
| `--color-primary-text`, `--color-secondary-text`, `--color-accent-text` | The brand color, darkened or lightened only as far as needed to read as text (4.5:1) on the slide background. |
| `--color-on-primary`, `--color-on-secondary`, `--color-on-accent` | Ink on top of a fill in that color. |
| `--color-emphasis`, `--color-on-emphasis` | The flooded treatment of covers and bands: `primary` on light themes, `surface` on dark ones. |
| `--color-subtle` | Secondary text. |
| `--color-rule` | Hairlines. |

## Density

The renderer counts the words and items on a slide and stamps `data-density`:

| Value | When | Effect |
|-------|------|--------|
| `sparse` | up to 40 words and 6 items, no table, chart, code, svg, html or embed | body type 14% larger, spacing 15% wider |
| `normal` | everything in between | |
| `dense` | 130 words or more, or 22 items or more | body type 12% smaller, spacing 20% tighter |

Items are blocks, bullets and table rows. Titles, display type and figures ignore density, so they keep one size across a deck. There is nothing to set by hand.

## Fit

When content still does not fit, the runtime steps `--fit-scale` through 1, 0.94, 0.88, 0.82 and 0.76 until it does. All type and spacing tokens multiply by it. The slide carries the outcome:

- `data-fit="0.88"`: the scale that was applied. `1` means untouched.
- `data-overflow="34"`: pixels that still stick out at 0.76. That part is cut off. `data-overflow-block` holds the address of the block.

It runs in the browser on every navigation and in the build before a PDF or PNG is captured. `verso snapshot` reports them as `fitScale` and `overflowPx`. Treat a shrunk slide as a mistake to fix by cutting words or splitting it: the title shrinks too, so it no longer matches its neighbours.

## Filling the height

Titled layouts share one frame: title zone at the top, content zone below. Inside the content zone:

- Lists stretch, up to `--row-max` per row, with a hairline between rows. Rows are equal, so lists with the same number of items share their rules across columns.
- A table stretches only when it is content of the whole slide. In a column, a tile or with `density: "compact"` its rows keep the height of their text.
- Cards and tiles in a row are equally high, and their content starts on one line. `stats` and `kpi-band` line up label, figure and change part by part.
- Charts, embeds and pictures take the space that is left. A chart always spans its column: it is drawn at several heights and the drawing that fits is shown.
- Headings in a column, and the title of a chart that opens one, are ruled column headers on a shared line.
- In the one-third and two-thirds layouts, a card or callout alone in the narrow column becomes a sidebar over the full height.
- Without lists or charts to fill the height, rows of cards form a band at mid height.

A `source` on a chart that ends its column sits on the same line as the `source` of a slide.

`align.vertical: "middle"` or `"bottom"` turns the stretching off and places the content as a block. In `content`, `agenda` and `big-number` the title moves with it.

## Cascade layers

The stylesheet uses `@layer verso.tokens, verso.base, verso.blocks, verso.layouts, verso.chrome, verso.transitions, verso.print`. CSS outside a layer beats all of them, whatever its specificity. A project's `styles.css` can override anything with a plain selector:

```css
.verso-slide { --margin-x: 120px; --fs-title: 48px; }
.verso-title { font-weight: 500; }
```

Colors and fonts are stamped inline on each slide, so change those in the theme or in `style_overrides`, not in CSS.

A fixed size you write yourself does not shrink with the slide. Prefer tokens, or multiply: `calc(64px * var(--fit-scale))`.

## Hooks for custom layouts

| Class or field | What it gives you |
|----------------|-------------------|
| `.verso-title`, `.verso-kicker` | Title and kicker type |
| `.verso-flow` | A vertical run of blocks with even spacing |
| `.verso-fill` | Makes a flow take the height and stretch its lists and cards |
| `.verso-tiles` > `.verso-tile` | Equal tiles. A card inside becomes the tile, so boxes never nest. |
| `.verso-level` | One row of cells whose parts share their lines. Set `--cells` and `--parts` (the most parts in any cell). |
| `.verso-cols` > `.verso-col` | Column grid. Set `grid-template-columns` for other proportions. |
| `frame.surface` on the layout | `"emphasis"` floods the slide with the brand color, `"image"` sets light text for a picture background |
| `frame.bleed` | Removes the slide margins |
| `frame.footer: false` | Keeps the deck footer off this layout |

The root element your layout returns fills the content area.

## Working on the stylesheet

Sources are `packages/layouts/src/css/*.css` plus one `layout.css` next to each layout. `pnpm build` joins them into `dist/styles.css`, the file exported as `@starside-io/verso-layouts/styles.css`, with the bundled fonts beside it. It is not committed. While editing, run `pnpm --filter @starside-io/verso-layouts css:watch` next to `verso dev`: the viewer picks up each rebuild.
