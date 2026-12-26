# Themes

A theme is a small JSON file (or an inline object in `deck.json`) declaring color roles and, optionally, typography. The runtime resolves every color reference through a four-level cascade and emits CSS variables that every layout reads.

## The cascade

```
theme defaults  →  deck.style_overrides  →  slide.style_overrides  →  block.style_overrides
```

Each level can override any subset of color roles. Later levels win.

## Color roles

| Role | What it's for |
|------|---------------|
| `primary` | Brand color. Titles on light themes, figures, rules and highlights on all. On dark themes titles take `foreground`, see `--color-title` in [Design system](./design-system.md). |
| `secondary` | Supporting brand color. Subheadings, dim text, secondary buttons. |
| `classic` | Canvas / page background. The cream / paper color. |
| `accent` | Highlights, hover states. Defaults to `secondary` if not set. |
| `surface` | Card / panel backgrounds, and on dark themes the fill of covers and banners. Defaults to 6% `primary` on the background. On a dark page lift it well clear of `background` (contrast 1.25 or more), projectors swallow less. |
| `muted` | Borders, soft dividers. Defaults to `secondary` at half strength. |
| `background` | Whole-deck background. Defaults to `classic`. Set explicitly for self-contained dark modes. |
| `foreground` | Body text. Defaults to near-black or near-white, whichever contrasts with `background`. |

## Typography, radius and fonts

All optional:

```json
{
  "name": "my-brand",
  "colors": { "primary": "#0B2545", "secondary": "#5B7C99", "classic": "#FFFFFF" },
  "typography": {
    "heading": "Brand Serif",
    "body": "Inter",
    "mono": "JetBrains Mono",
    "heading_weight": 600,
    "scale": 1
  },
  "radius": 0,
  "fonts": [
    { "family": "Brand Serif", "src": "assets/brand-serif.woff2", "weight": "400 700" },
    { "family": "Brand Serif", "src": "assets/brand-serif-italic.woff2", "weight": "400 700", "style": "italic" }
  ]
}
```

| Field | Default | |
|-------|---------|---|
| `typography.heading`, `body` | Inter | A family name or a CSS font list. `heading` falls back to `body`. |
| `typography.mono` | system mono | Code blocks and inline code. |
| `typography.heading_weight` | 620 | 100 to 900. |
| `typography.scale` | 1 | Multiplies every type size, 0.8 to 1.25. For a typeface that runs small or large. |
| `radius` | 8 | Corner radius of cards, tiles and pictures in canvas pixels. 0 is square. |
| `fonts` | | Font files the theme ships: `family`, `src` (a URL, or a file under `assets/`), `weight` (a number, or a range for variable fonts), `style`. |

Inter ships with Verso (SIL Open Font License) and is embedded in every export, so a deck looks the same on every machine. Exports also embed font files from the project. Fonts loaded from a URL stay remote and need a connection.

## Built-in themes

Listed by `verso themes`, shipped with `@starside-io/verso-themes`:

<!-- generated:theme-picker:start -->

| Theme | Looks | Pick it for |
| --- | --- | --- |
| `verso-slate` | Neutral, blue, light | The default. Product updates, internal decks, no strong wish. |
| `verso-executive` | Corporate, sober, light | Business and board decks, strategy, anything with many numbers. Pick this one when unsure. |
| `verso-warm` | Warm, terracotta, paper | People, culture, hospitality, workshops, storytelling. |
| `verso-mono` | Black and white, stark, red accent | Editorial, design and brand talks. |
| `verso-forest` | Green, natural, cream | Sustainability, health, food, the public sector. |
| `verso-neon` | Dark, loud, magenta and cyan | Developer events and launches on a stage. Not for print. |
| `verso-mars` | Dark, warm, rust | Keynotes and evening events. Not for print. |

<!-- generated:theme-picker:end -->

A new deck starts with `verso-slate`. Body text meets WCAG AA contrast on every built-in theme.

## Authoring a theme

Two ways: a project-local JSON file, or inline in the manifest.

### Project-local JSON

```bash
verso theme add ./my-brand.json
```

`my-brand.json`:

```json
{
  "name": "my-brand",
  "colors": {
    "primary": "#1A3C6E",
    "secondary": "#4A90D9",
    "classic": "#F0EAD2",
    "accent": "#d1603d"
  }
}
```

The CLI copies the file into `themes/<name>.json` and sets `manifest.theme: "my-brand"`. Project-local themes win on name collision with built-ins, so you can also override `verso-slate.json` to retheme the default.

### Inline in the manifest

```json
{
  "title": "My Deck",
  "theme": {
    "name": "inline-brand",
    "colors": {
      "primary": "#000",
      "secondary": "#666",
      "classic": "#fff"
    }
  },
  "slide_order": [...]
}
```

Useful for one-off decks. The editor's Themes tab shows inline themes as read-only; switch to a project-local theme to edit through the UI.

## Per-deck / per-slide / per-block overrides

You can override any role at any level without copying the whole theme.

```json
// deck.json: override accent for the whole deck
{
  "theme": "verso-slate",
  "style_overrides": { "accent": "#ff0066" }
}
```

```json
// slides/cover.json: make this slide bg darker
{
  "id": "cover",
  "layout": "cover",
  "style_overrides": { "background": "#0a0a0a", "foreground": "#ffffff" }
}
```

```json
// inside a slide's content: a single card with a primary tone
{
  "type": "card",
  "tone": "primary",
  "style_overrides": { "primary": "#ff8800" },
  "content": [...]
}
```

## CSS variables emitted

For each level, the runtime emits CSS variables on the wrapping element:

| Role | CSS var |
|------|---------|
| `primary` | `--color-primary` |
| `secondary` | `--color-secondary` |
| `classic` | `--color-classic` |
| `accent` | `--color-accent` |
| `surface` | `--color-surface` |
| `muted` | `--color-muted` |
| `background` | `--color-background` |
| `foreground` | `--color-foreground` |

A few more are derived from the roles, such as legible text versions of the brand colors. See [Design system](./design-system.md#color). A block restates the variables only when it has `style_overrides`; everything else inherits from the slide.

Layouts and components reference these via `var(--color-primary)` etc. Never hard-code a hex in a layout; you'd break theming.

## Editor: the Themes tab

`verso edit` ships a Themes tab in the right pane with:

- A list of every theme available (built-ins + project-local).
- Click to switch. The viewer reloads with the new theme.
- For project themes: clickable color swatches that open the native color picker. "Edit details" expands to show every role with both a picker and a hex input.
- "Edit details" also sets the heading and body font, heading weight, type scale and corner radius.
- For built-ins: read-only. "Duplicate to project" creates an editable copy in `themes/`.
