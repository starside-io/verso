# Blocks

Every built-in block type. The same data comes from `verso blocks --json` (list) and `verso blocks <type> --json` (one block with examples), which also include the custom blocks of a project. The `chart` block has its own file: [charts.md](charts.md).

<!-- insert: block-index -->

## Fields every block accepts

<!-- insert: common-fields -->

## Inline formatting

Text fields accept a few Markdown markers: `**bold**`, `*italic*`, `` `code` ``, `[label](https://example.com)`, `~~struck~~` and `==highlight==` (accent color). A backslash escapes a marker. It works in slide titles and headers, headings, text, bullets, quotes, callouts, captions, card headers and table cells. HTML typed into a text field shows up as text.

Bold the key phrase of a sentence, not the sentence. Use `==highlight==` once per slide at most.

## Icons

`icon`, `card` and `bullets` items take [Phosphor](https://phosphoricons.com) icon names in kebab-case. A name that does not exist leaves a gap without an error, so check the snapshot.

<!-- insert: blocks -->

## Rules for `svg` and `html`

These two are an escape hatch for a custom diagram that no chart, table or layout can express. Most decks need none.

- Color with `var(--color-primary)`, `var(--color-secondary)`, `var(--color-accent)`, `var(--color-surface)`, `var(--color-muted)`, and use `currentColor` for text and neutral lines. Never write a hex value: it breaks when the theme changes.
- Tints: `color-mix(in srgb, var(--color-primary) 12%, transparent)`.
- Give an SVG a `viewBox` and an `alt`. Keep labels at 24 units or more when the viewBox is about 1600 wide, because they scale with the drawing.
- Scripts, event handlers, forms, iframes and external stylesheets are removed when the slide renders.
- Look at the result in the snapshot. Validation cannot tell whether a drawing is right.

<!-- design-system: refresh after merge (token names for spacing, type and chart colors) -->
