# Blocks

Every built-in block type. The same data comes from `verso blocks --json` (list) and `verso blocks <type> --json` (one block with examples), which also include the custom blocks of a project. The `chart` block has its own file: [charts.md](charts.md).

<!-- insert: block-index -->

## Fields every block accepts

<!-- insert: common-fields -->

## Inline formatting

Text fields accept a few Markdown markers: `**bold**`, `*italic*`, `` `code` ``, `[label](https://example.com)`, `~~struck~~` and `==highlight==` (accent color). `:harvey-0:`, `:harvey-25:`, `:harvey-50:`, `:harvey-75:` and `:harvey-100:` draw a Harvey ball, see [patterns.md](patterns.md#options-scored-against-criteria). A backslash escapes a marker. It works in slide titles and headers, headings, text, bullets, quotes, callouts, captions, card headers and table cells. HTML typed into a text field shows up as text.

Bold the key phrase of a sentence, not the sentence. Use `==highlight==` once per slide at most.

A line break in the JSON string (`\n`) breaks the line in all of these fields, table cells included. That is how a cell holds two measures, see [patterns.md](patterns.md#tranches-and-gates).

## How much a block holds

A block that is too full shrinks the whole slide. [layouts.md](layouts.md#how-much-fits) has the measured limits for tables, driver trees, plans and lists.

In tables and charts look for orphans: a cell or label that wraps and leaves one short word on its last line ("$2.4M a / year"). No tool reports them. Move the unit into the column label, set `width` on the column, or shorten the text.

## Icons

`icon`, `card` and `bullets` items take [Phosphor](https://phosphoricons.com) icon names in kebab-case. `verso validate` flags names that do not exist and suggests close ones.

<!-- insert: blocks -->

## Rules for `svg` and `html`

These two are an escape hatch for a custom diagram that no chart, table or layout can express. Most decks need none.

- Look at the result in the snapshot. Validation cannot tell whether a drawing is right. The snapshot warns when a block renders with no visible size.
- Colors come from the theme. Never write a hex value: it breaks when the theme changes.

| Variable | Use |
| --- | --- |
| `--color-primary`, `--color-secondary`, `--color-accent`, `--color-muted`, `--color-surface` | Fills and lines in the theme's colors |
| `--color-primary-text`, `--color-secondary-text`, `--color-accent-text` | The same colors as text, darkened or lightened until they are legible on the page |
| `--color-on-primary`, `--color-on-secondary`, `--color-on-accent` | Text on top of a fill in that color |
| `--color-emphasis`, `--color-on-emphasis` | The strong fill of covers and bands, and text on it |
| `--color-subtle` | Secondary text |
| `--color-rule` | Hairlines |
| `--color-background`, `currentColor` | The page, and body text |

- Tints: `color-mix(in srgb, var(--color-primary) 12%, transparent)`.
- Sizes in `html`: `var(--fs-body)` (30px), `var(--fs-small)` (26px), `var(--fs-h2)` (40px), `var(--space-3)` to `var(--space-6)` (24 to 64px), `var(--radius)`. They follow the theme and shrink with the slide. For anything else use `px`. The slide is a fixed 1920x1080 canvas, so never use `rem`, `vw` or `vh`.
- Give an SVG a `viewBox` and an `alt`. For measures, arrows and a complete example see [diagrams.md](diagrams.md).
- Scripts, event handlers, forms, iframes and external stylesheets are removed when the slide renders.
