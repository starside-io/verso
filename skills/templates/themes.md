# Themes

A theme is a set of color roles, optionally with fonts and a corner radius. Every layout and block reads it, so changing `theme` in `deck.json` restyles the whole deck. `verso themes --json` lists what a project can use.

## Which theme

A deck without a `theme` uses `verso-slate`. For business decks set `verso-executive`. When someone asks for a mood ("warmer", "greener", "darker"), go by the second column.

<!-- insert: theme-picker -->

Pick one theme per deck. Ask for brand colors if the deck is for a company. Light themes suit printed and emailed decks, dark ones a stage.

## Values

<!-- insert: themes -->

A role shown as "derived" is computed from the others.

## Roles

| Role | Use |
| --- | --- |
| `primary` | Brand color: titles, highlighted marks, the fill of covers. |
| `secondary` | Supporting color: bullets, connectors, second series. |
| `accent` | The one thing to look at. Falls back to `secondary`. |
| `classic` | Page color on light themes, when `background` is missing. |
| `surface` | Card fills. Derived from `primary` when missing. |
| `muted` | Quiet lines. Derived from `secondary` when missing. |
| `background`, `foreground` | Page and text color. Set both for a dark theme. |

Blocks refer to roles through `tone` (`primary`, `secondary`, `accent`, `muted`, `surface`). For the CSS variables in `svg` and `html` blocks see [blocks.md](blocks.md#rules-for-svg-and-html).

## Brand themes

For a brand, write one project theme, `themes/acme.json`. Only `name` and three colors are required:

```json
{
  "name": "acme",
  "colors": {
    "primary": "#0B3D2E",
    "secondary": "#5B8E7D",
    "classic": "#FAFAF7",
    "accent": "#D9822B"
  },
  "typography": { "heading": "Acme Serif", "body": "Inter", "heading_weight": 600, "scale": 1 },
  "radius": 0,
  "fonts": [{ "family": "Acme Serif", "src": "assets/acme-serif.woff2", "weight": "400 700" }]
}
```

Then set `"theme": "acme"` in `deck.json`.

- Inter is built in and embedded in every export. Any other family needs an entry in `fonts`, or readers without it see a fallback.
- `scale` (0.8 to 1.25) evens out a typeface that runs small or large. It is not a way to fit more text.
- `radius` is in pixels, 0 is square.
- A brand color that is too light for text is darkened automatically where it is used as text, and text on top of it switches between light and dark. Still look at the snapshot.

## Overrides

`style_overrides` changes roles for the whole deck (in `deck.json`), one slide, or one block. The closest level wins. The keys are the roles directly:

```json
{ "style_overrides": { "background": "#0B1F33", "foreground": "#F4F6F8" } }
```

Use it rarely. One dark slide can mark a turning point. Different colors on every slide look like a mistake.
