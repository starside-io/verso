# `verso blocks`

Lists the content blocks, or describes one of them with its fields and examples.

## Synopsis

```
verso blocks [type] [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory, for its custom blocks. Default: current working directory. |
| `--json` | Print the result as JSON on stdout. |

Exit code: `0` on success, `1` for an unknown block type or project, or a `verso.config.*` that does not load.

## JSON output

`verso blocks <type> --json`:

```json
{
  "ok": true,
  "commonFields": [
    { "name": "path_include", "type": "string[]", "required": false, "description": "..." }
  ],
  "block": {
    "type": "callout",
    "source": "built-in",
    "documented": true,
    "label": "Callout",
    "category": "Decoration",
    "description": "...",
    "whenToUse": "...",
    "avoidWhen": "...",
    "fields": [
      { "name": "text", "type": "string", "required": true, "description": "..." },
      {
        "name": "tone",
        "type": "\"info\" | \"warn\" | \"success\" | \"danger\"",
        "required": false,
        "default": "info",
        "description": "..."
      }
    ],
    "examples": [{ "type": "callout", "tone": "warn", "text": "..." }]
  }
}
```

`verso blocks --json` returns `blocks`, a list of the same objects without `examples`.

| Field | Meaning |
|-------|---------|
| `commonFields` | Optional fields that every block accepts. |
| `fields[].type` | A TypeScript-like type, derived from the schema. |
| `fields[].default` | What applies when the field is left out. Absent when there is no fixed default. |
| `documented` | `false` for a custom block, which only has `type`, `source`, `documented` and `category`. |

On failure: `{ "ok": false, "error": "..." }`.

## Examples

```bash
verso blocks             # all blocks by category
verso blocks chart       # fields and examples of one block
```

The full reference is in [blocks.md](../blocks.md).
