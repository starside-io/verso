# `verso validate`

Checks a deck without rendering it. Run it after every edit: it finds what would break the render, and flags slides that are likely to read badly.

## Synopsis

```
verso validate [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `--strict` | Fail on warnings too. |
| `--json` | Print the report as JSON on stdout. |

Exit code: `0` when the deck passes, `1` when it has errors (or warnings, with `--strict`).

## JSON output

```json
{
  "ok": false,
  "errors": 1,
  "warnings": 1,
  "issues": [
    {
      "severity": "error",
      "code": "asset-missing",
      "slideId": "team",
      "path": "content[0].src",
      "message": "image block points to \"assets/team.png\", which does not exist in the project.",
      "hint": "Put the file in assets/ and reference it as \"assets/<file>\"."
    },
    {
      "severity": "warning",
      "code": "bullets-too-many",
      "slideId": "roadmap",
      "path": "content[1].items",
      "message": "Bullet list has 9 items (aim for 6 or fewer).",
      "hint": "Split the slide or group the points into columns or cards."
    }
  ]
}
```

| Field | Meaning |
|-------|---------|
| `severity` | `error` or `warning`. |
| `code` | Stable identifier, listed below. Match on this rather than on `message`. |
| `slideId` | The slide concerned. Absent for deck-level issues. |
| `path` | Where in the file, as a JSON path (`content[0].items[2]`, `slots.left[0].text`). For unreadable files, the file name. |
| `message`, `hint` | What is wrong, and how to fix it (optional). |

A missing project is reported the same way (`manifest-missing`), so the output always has this shape.

## Errors

| Code | Cause |
|------|-------|
| `manifest-missing` | No `deck.json` in the project directory. |
| `json-invalid` | Syntax error. The message gives the line and column. |
| `manifest-schema`, `slide-schema`, `theme-schema` | A file does not match its schema. |
| `block-schema` | A built-in block has a missing or mistyped field, for example `bullets` without `items`. |
| `slide-id-mismatch` | The slide's `id` differs from its filename. |
| `slide-id-duplicate` | Two files share one slide id. |
| `missing-slide` | `slide_order` lists a slide that does not exist. |
| `theme-not-found` | `theme` names neither a built-in nor a project theme. |
| `asset-missing` | A local `src` or `fallback_src` points to a file that does not exist. |
| `asset-outside-project` | A local `src` or `fallback_src` leaves the project folder. |
| `config-load-failed` | `verso.config.*` threw while loading. |
| `unknown-layout`, `unknown-block-type` | Not built in, and not registered in `verso.config.*`. |
| `unknown-slot` | The layout has no slot with that name. |
| `slot-too-few-blocks`, `slot-too-many-blocks`, `slot-wrong-block-type` | A slot does not hold what the layout needs. |
| `content-too-few-blocks`, `content-uneven-blocks`, `content-missing-image`, `content-missing-headings` | A flat `content` array does not fit the layout. |

## Warnings

| Code | Cause |
|------|-------|
| `orphan-slide` | A slide file is not in `slide_order`, so it never appears. |
| `slide-order-duplicate` | A slide is listed more than once. |
| `unknown-path` | `path_include` or `path_exclude` names an undefined path. |
| `content-not-rendered` | Blocks are in the file but the layout does not show them. |
| `slide-empty` | No content blocks, on a layout that needs them. |
| `title-too-long` | Title over 90 characters. |
| `bullets-too-many` | More than 6 items in one `bullets` block. |
| `bullet-too-long` | A bullet over 140 characters. |
| `layout-overused` | One layout on more than half of the slides (decks of 6 or more). |
| `layout-repeated` | 3 or more slides in a row with the same layout, judged per path. |

## For AI agents

1. Edit the deck.
2. Run `verso validate --json` and fix every error. Use `slideId` to find the file (`slides/<slideId>.json`) and `path` to find the field.
3. Treat warnings as design feedback: fix them, or have a reason not to.
4. Run [`verso snapshot --json`](./snapshot.md) to see the result.
