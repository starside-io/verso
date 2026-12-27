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
| `--source-gap` | 40px | Least space between the content and the source line. |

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
| `--space-4` | 32px | | `--row-gap` | 28px between the items of a list, 18px in cards. `--row-max` (118px) caps the rows of a table. |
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
| `--color-title` | Titles and headings: `primary-text` on light themes, `foreground` on dark ones, where primary is kept for figures, highlights and rules. Set it in `styles.css` to change it: `.verso-slide { --color-title: var(--color-primary) !important; }`. |
| `--color-on-primary`, `--color-on-secondary`, `--color-on-accent` | Ink on top of a fill in that color. |
| `--color-emphasis`, `--color-on-emphasis` | The flooded treatment of covers and bands: `primary` on light themes, `surface` on dark ones. |
| `--color-subtle` | Secondary text. |
| `--color-rule` | Hairlines. |

## Density

Body type and spacing come in four grades:

| `data-grade` | Body type | Spacing |
|--------------|-----------|---------|
| `small` | 0.88 | 0.8 |
| `normal` | 1 | 1 |
| `large` | 1.12 | 1.15 |
| `larger` | 1.25 | 1.3 |

The renderer counts the words and items on a slide and stamps an estimate as `data-density`:

| Value | When | Starts at |
|-------|------|-----------|
| `sparse` | up to 65 words and 10 items, no table, chart, code, svg, html or embed | `large` |
| `normal` | everything in between | `normal` |
| `dense` | 130 words or more, or 22 items or more | `small` |

Items are blocks, bullets and table rows. The browser then measures the slide and stamps the final `data-grade` (see below). Titles ignore the grade, so they keep one size across a deck, and body type never exceeds 44px, so it stays below them. There is nothing to set by hand.

The `typography.scale` of a theme multiplies titles and figures in full. Body type takes all of it on `large` and `larger` slides, half on `normal` ones and a quarter on `small` ones.

## Fit

When content does not fit, the runtime takes back what made it larger, in this order, until it does:

1. A `large` slide becomes `normal`.
2. With a `typography.scale` above 1, body type and figures drop to scale 1, then the grade to `small`. Titles keep the scale of the theme, except on covers and dividers.
3. `--fit-scale` steps through 0.94, 0.88, 0.82 and 0.76. All type and spacing tokens multiply by it, the title included.

The slide carries the outcome:

- `data-fit="0.88"`: the scale that was applied. `1` means untouched.
- `data-overflow="34"`: pixels that still stick out at 0.76. That part is cut off. `data-overflow-block` holds the address of the block.

It runs in the browser on every navigation and in the build before a PDF or PNG is captured. `verso snapshot` reports them as `fitScale` and `overflowPx`. Treat a shrunk slide as a mistake to fix by cutting words or splitting it: the title shrinks too, so it no longer matches its neighbours.

## Balance

A slide that fits may leave much of its height empty. The body is everything between the title and the source line or footer. The same pass that fits a slide then does four things to it:

1. **Grow.** If more than 18% of the body height is free, the slide gets the largest grade that still leaves 14% free, fits, and breaks no word.
2. **Open.** The rows of tables, lists, agendas and trees and the gaps between blocks then open by up to 1.8 times, until 8% of the height is free. The first line stays where it is, so a short body reaches down the slide instead of floating in it. The slide carries the factor as `--air`.
3. **Align.** Columns that are built alike share their rows (see below).
4. **Place.** The body starts one `--title-gap` below the title, on the same line on every slide and in every layout. Only a body that leaves more than 40% of its height free even then moves down, such as a `timeline` or a single sentence: by 0.9 pixels for each further free pixel, until 45% of the free height is above it and 55% below. A line more or less therefore never makes the body jump. A `callout-banner` holds its own title, so it starts to move from 6% on.

At the other end, at least `--source-gap` (40px) stays free between the body and the source line, however full the slide is.

The title, the source line and the footer never move. Columns move as a group and stay level with each other. Charts, embeds and pictures take the free height themselves, so slides built around one keep starting at the top. Rows and tiles are not stretched to look full.

**Aligned rows.** When columns, tiles, lanes or steps that sit side by side hold the same types of blocks in the same order, each heading, bullet, table row and block takes the height of its tallest neighbour. The second point on the left then starts level with the second point on the right, and headings share a rule. Lists may differ in length. Nothing is aligned when the structures differ, and it stops at a row that would open a gap of more than three empty lines. Growing takes the aligned height into account. A slide is never shrunk to fit the rows in: when they do not fit, only the headings are aligned.

Columns that open with a rule, under a heading, a chart title or the header of a table, have those rules on one line whatever else they hold.

`align.vertical: "top"` turns the growing, opening and placing off for a slide.

## Filling the height

Titled layouts share one frame: title zone at the top, content zone below. Inside the content zone:

- Lists never stretch. A row is as tall as its text plus one even gap, so a list reads as one group. Columns whose lists have at most four points are set a size larger.
- Only a list over the full width (`content`, `title-band`) and the `agenda` have hairlines between their rows.
- A table stretches only when it is content of the whole slide. In a column, a tile or with `density: "compact"` its rows keep the height of their text.
- The text of a table starts on the left edge of its column and ends on the right one, level with the title. In a table with a tinted row or edge column, everything hangs out by `--table-hang` (16px) on both sides: the band, the rule under the header and every line. The outline stays one rectangle.
- A `gantt` stretches its rows like a table, and a `matrix` takes the space that is left like a chart. A `driver-tree` keeps its height.
- Cards and tiles in a row are as high as the fullest one needs, with their content set from the top. `stats` and `kpi-band` line up label, figure and change part by part.
- A `callout` keeps its size across a deck: at most 32px, or 34px as a sidebar, however far the type around it grows.
- Text beside a picture starts level with its upper edge. `align.vertical: "middle"` sets it at mid height.
- Charts, embeds and pictures take the space that is left. A chart always spans its column, from its first label to its last: it is drawn at several sizes and the drawing that fits is shown. An `aspect` is a ceiling on its height: where less is left the chart gets flatter, not narrower. Its plot is at least 160px high under a title and 240px without one. The HTML export keeps only that one. Space for labels is measured with the widths of Inter. With another body font it is an estimate, so a few pixels may stay free. A donut is round and stands centered with its labels.
- Headings in a column, and the title of a chart that opens one, are ruled column headers on a shared line.
- In the one-third and two-thirds layouts, a card or callout alone in the narrow column becomes a sidebar as tall as the other column. The ask of an `executive-summary` is as tall as the findings only when it comes close to filling that height: a short one is set a size larger in a box of its own height. A few lines of text beside a chart without a title sit at its mid height.

When exactly one chart on a slide has a `source` and the slide has none, that source is printed where the `source` of a slide goes. Several sourced charts keep theirs under each drawing.

`align.vertical: "middle"` or `"bottom"` places the content as a block and stops tables from stretching. In `content`, `agenda` and `big-number` the title moves with it.

## Figures

A heading of up to 16 characters that holds a number ("$31M", "4 of 6", "8 months") is marked `data-figure`, and `--chars` holds its width. `stats`, `kpi-band`, `big-number`, the lead tile of `bento`, and level 1 headings in `compare` and in the narrow column of the one-third layouts set it at poster size, as large as its space allows. A word after the number is set at half size.

## Typographic characters

Rendered text gets curly quotes and apostrophes, a true minus sign before negative numbers, and a non-breaking space between a number and its unit ("8 km", "$1.5 million", "1 February"), and inside a short range ("61% to 76%", "2027 to 2030"). Any other word may move to the next line. Lines are balanced in headings, table cells and roadmap lanes, and in the labels of charts, so that no word is left alone on the last one. Paragraphs, bullets and callouts fill their width. Sources keep plain characters. Code, `svg` and `html` blocks are left alone, and a backslash (`\"`) keeps one straight quote.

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
| `.verso-fill` | Makes a flow take the height and stretch its tables, charts and cards |
| `.verso-tiles` > `.verso-tile` | Equal tiles. A card inside becomes the tile, so boxes never nest. |
| `.verso-level` | One row of cells whose parts share their lines. Set `--cells` and `--parts` (the most parts in any cell). |
| `.verso-cols` > `.verso-col` | Column grid. Set `grid-template-columns` for other proportions. |
| `frame.surface` on the layout | `"emphasis"` floods the slide with the brand color, `"image"` sets light text for a picture background |
| `frame.bleed` | Removes the slide margins |
| `frame.footer: false` | Keeps the deck footer off this layout |

The root element your layout returns fills the content area.

## Working on the stylesheet

Sources are `packages/layouts/src/css/*.css` plus one `layout.css` next to each layout. `pnpm build` joins them into `dist/styles.css`, the file exported as `@starside-io/verso-layouts/styles.css`, with the bundled fonts beside it. It is not committed. While editing, run `pnpm --filter @starside-io/verso-layouts css:watch` next to `verso dev`: the viewer picks up each rebuild.
