# `verso theme`

Manage themes for the current project. Two sub-commands.

## `verso theme add <target>`

Adds a theme by built-in name **or** by file path.

### Synopsis

```
verso theme add <target> [options]
```

### Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |

### Examples

```bash
# Copy a built-in theme into the project to customise it
verso theme add verso-warm

# Add a custom theme by copying a JSON file into themes/
verso theme add ./brand.json
```

Both forms write the theme to `<project>/themes/<theme-name>.json`, where you can edit it. An existing file is left alone. Then set `theme` in `deck.json` to that name. A project theme replaces a built-in one of the same name.

## `verso theme list`

Lists the themes of the project. Same as [`verso themes`](./themes.md).

## Theme file shape

```json
{
  "name": "brand",
  "colors": {
    "primary": "#1A3C6E",
    "secondary": "#4A90D9",
    "classic": "#F0EAD2",
    "accent": "#d1603d",
    "surface": "#E0DBC3",
    "muted": "#7CA982",
    "background": "#FFFFFF",
    "foreground": "#1C1C1C"
  }
}
```

`primary`, `secondary`, and `classic` are required. The rest are optional with sensible fallbacks:

- `accent` → `secondary`
- `surface` → mix of `primary` + neutral
- `muted` → mix of `secondary` + neutral
- `background` / `foreground` → undefined unless set explicitly (themes that want a dark mode set them)

See [themes.md](../themes.md) for the full cascade rules.
