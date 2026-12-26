# `verso layouts`

Lists the layouts, or describes one of them with its slots and a complete example slide. Run it to decide which layout fits the content of a slide.

## Synopsis

```
verso layouts [name] [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-c, --category <name>` | Only this category, for example `Grids`. Case does not matter. |
| `--all` | Include aliases, which are only kept for older decks. |
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `--json` | Print the result as JSON on stdout. |

Inside a project, or with `--dir`, the layouts registered in `verso.config.*` are listed too. Those without a `meta` object show up as "custom, no metadata". Outside a project you get the built-in ones.

Exit code: `0` on success, `1` for an unknown layout, category or project, or a `verso.config.*` that does not load.

## JSON output

`verso layouts --json`:

```json
{
  "ok": true,
  "layouts": [
    {
      "name": "one-third-right",
      "source": "built-in",
      "documented": true,
      "label": "One third right",
      "category": "Asymmetric splits",
      "description": "...",
      "whenToUse": "...",
      "avoidWhen": "...",
      "usesTitle": true,
      "usesHeader": true,
      "slots": [
        { "name": "left", "description": "...", "min": 1 },
        { "name": "right", "description": "...", "min": 1 }
      ]
    }
  ]
}
```

`verso layouts <name> --json` returns `{ "ok": true, "layout": { ... } }` with the same fields plus `example`, a full slide to start from.

| Field | Meaning |
|-------|---------|
| `source` | `built-in`, or `project` when `verso.config.*` defines or replaces it. |
| `documented` | `false` for a custom layout without `meta`. Such an entry only has `name`, `source`, `documented` and `category`. |
| `aliasOf` | The layout to use instead. Only on aliases. |
| `slots[].accepts` | Allowed block types. Absent when every type is allowed. |
| `slots[].min`, `slots[].max` | Block count. Absent `min` means the slot is optional, absent `max` means no limit. |

On failure: `{ "ok": false, "error": "Unknown layout \"comparison\". Closest: compare, ..." }`.

## Examples

```bash
verso layouts                      # all layouts by category
verso layouts compare              # one layout, with its example
verso layouts --category grids
```

See [layouts.md](../layouts.md) for the full reference and for writing your own.
