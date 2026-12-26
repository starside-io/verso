# `verso themes`

Lists the built-in themes and the ones of the current project, with their colors. `verso theme list` does the same.

## Synopsis

```
verso themes [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `--json` | Print the result as JSON on stdout. |

Works outside a project too, with the built-in themes only. Exit code: `0` on success, `1` when `--dir` is not a project.

## JSON output

```json
{
  "ok": true,
  "themes": [
    {
      "name": "acme",
      "colors": { "primary": "#0B3D2E", "secondary": "#5B8E7D", "classic": "#FAFAF7" },
      "source": "project",
      "active": true
    }
  ],
  "issues": []
}
```

| Field | Meaning |
|-------|---------|
| `source` | `built-in`, `project` (a file in `themes/`), `config` (`verso.config.*`) or `inline` (written in `deck.json`). A project theme replaces a built-in one of the same name. |
| `active` | The theme `deck.json` uses. |
| `issues` | Theme files that could not be read, in the shape of [`verso validate`](./validate.md#json-output). |

Every other field of the theme is passed through as written. To use a theme, set `theme` in `deck.json` to its name. See [themes.md](../themes.md).
