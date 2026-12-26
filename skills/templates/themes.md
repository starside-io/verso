# Themes

A theme is a set of color roles. Every layout and block reads the roles, so changing `theme` in `deck.json` restyles the whole deck. `verso themes --json` lists what a project can use.

<!-- design-system: refresh after merge (typography, new themes, which theme to pick by default) -->

## Built-in themes

<!-- insert: themes -->

A role shown as "derived" is computed from the others.

Pick one theme per deck. Ask for brand colors if the deck is for a company; otherwise use the default. Light themes suit printed and emailed decks. Use the dark ones for a stage.

## Roles

| Role | Use |
| --- | --- |
| `primary` | Brand color: headings, highlighted marks. |
| `secondary` | Supporting color: connectors, second series. |
| `accent` | The one thing to look at. Falls back to `secondary`. |
| `classic` | Page background on light themes. |
| `surface` | Card fills. Derived from `primary` when missing. |
| `muted` | Quiet lines. Derived from `secondary` when missing. |
| `background`, `foreground` | Page and text color. Set both for a dark theme. |

Blocks refer to roles through `tone` (`primary`, `secondary`, `accent`, `muted`, `surface`). In `svg`, `html` and project CSS, use `var(--color-primary)` and so on.

## Brand colors

For a brand, write one project theme, `themes/acme.json`:

```json
{
  "name": "acme",
  "colors": {
    "primary": "#0B3D2E",
    "secondary": "#5B8E7D",
    "classic": "#FAFAF7",
    "accent": "#D9822B"
  }
}
```

Then set `"theme": "acme"` in `deck.json`. Check the contrast of white text on `primary`, and of `primary` on `classic`.

## Overrides

`style_overrides` changes roles for the whole deck (in `deck.json`), one slide, or one block. The closest level wins. The keys are the roles directly:

```json
{ "style_overrides": { "background": "#0B1F33", "foreground": "#F4F6F8" } }
```

Use it rarely. One dark slide can mark a turning point. Different colors on every slide look like a mistake.
