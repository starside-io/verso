# `verso schema`

Prints the JSON Schema for Verso's files, for editor autocomplete, external validators, or an AI agent that needs the exact shape of a slide.

## Synopsis

```
verso schema [manifest|slide|theme] [options]
```

| Name | Describes |
|------|-----------|
| `manifest` | `deck.json` |
| `slide` | `slides/*.json` |
| `theme` | `themes/*.json` |

Without a name, prints one object holding all three: `{ "manifest": ..., "slide": ..., "theme": ... }`.

## Options

| Flag | Description |
|------|-------------|
| `-o, --out <file>` | Write to a file instead of stdout. Overwrites an existing file. |
| `--json` | Report the outcome of `--out`, and errors, as JSON. The schema itself is always JSON. |

Exit code: `0` on success, `1` for an unknown name.

## JSON output

`verso schema slide` prints the schema. `verso schema slide --out slide.json --json` prints:

```json
{ "ok": true, "file": "/abs/path/slide.json" }
```

An unknown name with `--json` prints `{ "ok": false, "error": "..." }`.

## Autocomplete in your editor

`verso init` and `verso new slide` write the schemas to `.verso/schema/` and point each generated file at them:

```json
{
  "$schema": "../.verso/schema/slide.json",
  "id": "intro"
}
```

VS Code and other editors read that key and offer autocomplete and inline errors, with no network access. Commit `.verso/schema/` along with the deck.

For an older project, `verso new slide` creates the folder. You can then add the key by hand: `./.verso/schema/manifest.json` in `deck.json`, `../.verso/schema/slide.json` in slides, `../.verso/schema/theme.json` in themes.

The schema accepts custom block types, so it cannot catch every mistake. [`verso validate`](./validate.md) is the authority.
