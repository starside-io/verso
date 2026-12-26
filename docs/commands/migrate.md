# `verso migrate`

Converts slides from the positional `content` array to named `slots`. The slides look the same afterwards, and blocks can then be moved, added or removed without shifting their neighbours.

## Synopsis

```
verso migrate [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `--dry-run` | Report what would change without writing. |
| `--json` | Print the result as JSON on stdout. |

Exit code: `0` when the deck was converted, even if single slides were skipped. `1` when it could not be loaded or written. If any file of the deck is broken, nothing is changed.

## What it does

- Rewrites every slide that can be converted, one file at a time and atomically. Other fields, including unknown ones, are kept. Files are formatted with two-space indentation.
- Sets `"schema_version": 2` in `deck.json`. Running the command again changes nothing.
- Leaves a slide alone when it already uses slots, has no content, or uses a custom layout that declares no slots.
- Skips a slide when the result would not be valid, for example two columns with content for one. Fix it by hand and run the command again.

**Audience paths.** The positional split used to run on the blocks left after path filtering, while slots are fixed. A slide with `path_include` or `path_exclude` on blocks inside `content` can therefore come out differently on some path. The command compares every path and warns about the slides and paths affected. Check them with `verso snapshot --path <id>`.

## JSON output

```json
{
  "ok": true,
  "dryRun": false,
  "schemaVersion": { "from": null, "to": 2 },
  "migrated": 1,
  "skipped": 1,
  "slides": [
    {
      "id": "options",
      "file": "slides/options.json",
      "layout": "compare",
      "status": "migrated",
      "slots": { "left": 2, "right": 2 },
      "warnings": []
    },
    {
      "id": "team",
      "file": "slides/team.json",
      "layout": "two-col",
      "status": "skipped",
      "reason": "Slide \"team\" (layout \"two-col\") has 0 blocks in slot \"right\" but needs at least 1. ...",
      "warnings": []
    }
  ]
}
```

`status` is `migrated`, `unchanged` or `skipped`. `slots` holds the number of blocks per slot. On failure: `{ "ok": false, "error": "...", "issues": [] }`, with issues in the shape of [`verso validate`](./validate.md#json-output).
