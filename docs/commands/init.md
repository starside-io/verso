# `verso init`

Scaffolds a new Verso project in a fresh directory.

## Synopsis

```
verso init [name] [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-t, --template <name>` | Template to scaffold. Default: `minimal`. |
| `--with-config` | Include a starter `verso.config.ts` for registering custom layouts / components / themes. |
| `--json` | Print the result as JSON on stdout. |

Exit code: `0` on success, `1` for an unknown template or a directory that is not empty.

`--json` prints `{ "ok": true, "dir": "/abs/my-deck", "template": "minimal", "needsInstall": false }`. `needsInstall` is `true` when `verso` is not on the PATH, so the project needs an `npm install` first. On failure: `{ "ok": false, "error": "..." }`.

## Templates

| Name | What you get |
|------|--------------|
| `blank` | An empty deck: `deck.json` and empty `slides/` and `assets/` folders. The best start when every slide will be written anyway. |
| `minimal` | A short sample deck on the default theme. |
| `branded` | A deck themed with a custom brand color palette, cover + closing slides. |
| `inline-theme` | Theme defined inline in `deck.json` rather than in `themes/`. |
| `multi-path` | Two `paths` defined (`sales`, `engineering`) with branched content. |
| `layouts-gallery` | One slide per built-in layout, a tour of what's possible. |
| `extended` | Everything: paths, themes, custom layout in `verso.config.ts`, every block type. |

## Examples

```bash
# Smallest deck
verso init my-deck

# Branded template with a config file
verso init q4-readout -t branded --with-config

# Multi-audience pitch
verso init sales-pitch -t multi-path
```

## Output

Creates the directory `<name>/` (defaults to `my-verso-deck`) with the chosen template's files and prints the next steps, including the commands an AI agent needs. Every template has a `footer` with page numbers.

It adds an `AGENTS.md` that tells any AI agent how to work on the deck: the steps, the rules and the commands.

It also writes JSON Schemas to `.verso/schema/` and references them from every generated file, so editors offer autocomplete. See [`verso schema`](./schema.md).
