# `verso snapshot`

Renders a path to images and measures every slide. It is the quickest way to look at a whole deck at once, and the way an AI agent can see what it made.

## Synopsis

```
verso snapshot [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `-p, --path <id>` | Path to render. Default: `full` if the deck declares it, else its first path. |
| `-o, --out <dir>` | Output directory. Default: `<project>/dist/snapshot/<path>/`. |
| `-s, --slides <ids>` | Comma-separated slide ids. Default: every slide of the path. |
| `-c, --cols <n>` | Contact sheet columns, 1 to 12. Default: `4`. |
| `--json` | Print the result as JSON on stdout. |

Exit code: `0` when the images were written, even if slides have warnings. `1` when the deck could not be rendered.

## What it writes

| File | Content |
|------|---------|
| `sheet-1.png`, `sheet-2.png`, ... | Contact sheets with up to 12 slides each. Every thumbnail is labelled with its position, slide id and layout. Overflowing slides have a red outline and the overshoot in pixels. |
| `01-<slideId>.png`, ... | Each slide at 1920x1080. |
| `report.json` | The same data as `--json`. |

With `--slides` the contact sheets are called `sheet-partial-1.png` and so on, and the report `report-partial.json`, so the sheets and the report of the last full run stay in place. The next full run removes the partial ones.

## JSON output

```json
{
  "sheets": ["/abs/deck/dist/snapshot/full/sheet-1.png"],
  "slides": [
    {
      "id": "roadmap",
      "index": 3,
      "layout": "content",
      "file": "/abs/deck/dist/snapshot/full/03-roadmap.png",
      "overflowPx": 212,
      "overflowBlock": { "type": "table", "path": "body:1" },
      "fillRatio": 1,
      "minFontPx": 20,
      "wordCount": 148,
      "fitScale": 0.76,
      "warnings": ["Content overflows the slide by 212px (table at body:1)."]
    }
  ]
}
```

`index` is the position in the path, starting at 1, and stays the same with `--slides`.

<!-- generated:measures:start -->

| Measure | Meaning | Warns | Usual fix |
| --- | --- | --- | --- |
| `overflowPx`, `overflowBlock` | Pixels of content outside the content area even at the smallest scale, and the block that sticks out furthest: `{ "type": "table", "path": "left:1" }` is the second block of slot `left`. `null` with an overflow means the title. | above 0 | That content is cut off in every export. Shorten it, move a block to another slot, choose a roomier layout, or split the slide. |
| `fitScale` | The scale the whole slide was shrunk to so that it fits, title included. `1` is untouched, 0.76 is the smallest. | below 1 | An error to fix, never to accept: the slide has smaller type than its neighbours. Cut words or split it until it says `1`. |
| `fillRatio` | Share of the area inside the margins that is covered by ink, 0 to 1: lines of text, pictures, table cells with content and the marks of charts and drawings. Card backgrounds and the space in stretched rows do not count. A full slide of text and charts reaches 0.3 to 0.6. | below 0.15 | The slide is nearly empty. Use a layout made for little content (`big-number`, `quote`, `callout-banner`), or merge it with its neighbour. Never pad it. |
| `minFontPx` | Smallest visible text on the 1920x1080 canvas. `null` without text. | below 18 | Too small to read. Usually a chart with many categories, a wide table, or a custom drawing. |
| `wordCount` | Words in the title and the blocks, chart labels included. The kicker, the source line and the footer do not count. | never | Above roughly 120 words the slide is a document. Move detail to `notes`. |

<!-- generated:measures:end -->

Five more warnings come without a measure:

- `Text runs 40px past the slide's side edge.` A long unbroken word or URL, a table with too many columns, or an element with a fixed width in custom markup.
- `Block svg at body:0 renders with no visible size.` Custom markup without a size, such as an `svg` without a `viewBox`.
- `Stretched list (bullets at left:1): one-line items stand further apart than twice their height.` The list was pulled apart to fill its column. Give it more to say, put it next to a chart or a table, or use a layout with less room.
- `Chart too flat (chart at body:0): its drawing is 178px high, below the 240px minimum.` A wide chart that shares its slide with a table or text and got little of the height. It still spans its column, but its marks hardly differ. Drop rows of the table or a sentence, or give the chart a slide of its own. Below 160px the slide shrinks instead.
- `Text was shrunk to 88% to fit.` Says the same as `fitScale`.

The fill warning is skipped for layouts that are sparse by design:

<!-- generated:fill-exempt:start -->

`agenda`, `big-number`, `callout-banner`, `chapter`, `closing`, `cover`, `hero`, `quote`, `section`, `title-only`

<!-- generated:fill-exempt:end -->

`fillRatio` used to be a share of the height, in which a stretched card or a ruled row counted as filled over its whole height. Since it measures ink, numbers are lower: 0.35 of the old measure is roughly 0.2 of the new one. A high value still does not prove that a slide looks good. Look at the sheet.

When rendering fails, the output is:

```json
{ "ok": false, "error": "...", "issues": [], "sheets": [], "slides": [] }
```

`issues` lists the problems in the deck that stopped it from rendering, from broken files to slides that do not fit their layout, in the shape described in [`verso validate`](./validate.md#json-output).

## Examples

```bash
verso snapshot                             # whole deck
verso snapshot --path sales --cols 3       # one audience, three thumbnails per row
verso snapshot --slides roadmap,team       # only the slides you just changed
```

## For AI agents

1. Run `verso validate --json` first and fix the errors.
2. Run `verso snapshot --json`, then open every image in `sheets`. Check the deck as a whole: do the layouts vary, is anything empty, crowded or cut off?
3. Open a slide's `file` when a thumbnail is not clear enough.
4. Fix each slide with a non-empty `warnings` array, then re-render just those with `--slides`.
