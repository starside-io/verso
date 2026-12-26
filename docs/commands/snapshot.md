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
      "fillRatio": 1,
      "minFontPx": 20,
      "wordCount": 148,
      "warnings": ["Content overflows the slide by 212px."]
    }
  ]
}
```

| Field | Meaning | Warns when |
|-------|---------|------------|
| `index` | Position in the path, starting at 1. Stays the same with `--slides`. | |
| `overflowPx` | Pixels of content past the top or bottom edge. That content is cut off in every export. | above 0 |
| `fillRatio` | Share of the slide's content height that text, media and cards occupy, from 0 to 1. | below 0.35 |
| `minFontPx` | Smallest visible text at 1920x1080. `null` when the slide has no text. | below 14 |
| `wordCount` | Visible words. The watermark is not counted. | |

The fill warning is skipped for layouts that are sparse by design: `cover`, `section`, `chapter`, `closing`, `title-only`, `quote`, `big-number`. Text that runs past the left or right edge also adds a warning.

A stretched card counts as filled over its whole height, so a high `fillRatio` does not prove the slide looks full. Look at the sheet.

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
