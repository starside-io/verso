# Upgrading a deck to v2

Existing decks open in v2 without changes to their files. They do look different. This page lists what changed, and how to keep the old look where you want it.

## In short

1. Run `verso validate` and fix the errors.
2. Run `verso snapshot` and look at the contact sheets. Slides with a warning need fewer words or another layout.
3. Decide on the colors: accept the new ones, or [pin the old ones](#theme-colors).
4. Run `verso migrate` to convert the slides to named slots. Optional, see [below](#named-slots).

## Closing, cover and chapter slides are filled

`closing`, `cover` and `chapter` used to sit on the page color, with the title in `primary`. They are now filled: with `primary` on light themes, with `surface` on dark ones. The text is set to match. `closing` and `cover` are also left aligned instead of centered, and `closing` has a tinted band down its right edge.

To get a plain closing slide back, give it an explicit `background`. An explicit background turns the fill off:

```json
{
  "id": "thanks",
  "layout": "closing",
  "title": "Thank you",
  "style_overrides": { "background": "#FFFFFF" },
  "align": { "horizontal": "center", "vertical": "middle" }
}
```

Use the page color of your theme if it is not white. The band stays. Hide it in the project's `styles.css`:

```css
.layout-closing .verso-ornament { display: none; }
```

## Theme colors

Colors changed for contrast on projectors and in print. These are all the values that differ:

| Theme | Role | Before | v2 |
|-------|------|--------|----|
| `verso-neon` | `background`, `classic` | `#0B0E1F` | `#080A17` |
| | `primary` | `#FF2E88` | `#FF3D91` |
| | `surface` | `#161B33` | `#1D2347` |
| `verso-mars` | `background`, `classic` | `#1A0E0A` | `#150B07` |
| | `primary` | `#E25C3C` | `#E86A4A` |
| | `surface` | `#2B1812` | `#38211A` |
| `verso-warm` | `primary` | `#C0622F` | `#9F4A1F` |
| | `accent` | `#3F8E7C` | `#2F7A6A` |
| `verso-mono` | `secondary` | `#5A5A5A` | `#6B6B6B` |

The light themes used to leave the page to `classic`. They now set `background` themselves, which changes the page of two of them:

| Theme | Page before | Page in v2 |
|-------|-------------|------------|
| `verso-slate` | `#F4F4F4` | `#FFFFFF` |
| `verso-warm` | `#FAF6F1` | `#FDFAF6` |
| `verso-mono` | `#FFFFFF` | `#FFFFFF` |

They also set `surface`, `muted` and `foreground`, which were derived before.

On dark themes titles take `foreground` instead of `primary`. See `--color-title` in [Design system](./design-system.md#color) to change that.

### Keep the old colors in one deck

Put the old values in `style_overrides` of `deck.json`. For `verso-neon`:

```json
{
  "theme": "verso-neon",
  "style_overrides": {
    "primary": "#FF2E88",
    "classic": "#0B0E1F",
    "background": "#0B0E1F",
    "surface": "#161B33"
  }
}
```

For `verso-mars`:

```json
"style_overrides": {
  "primary": "#E25C3C",
  "classic": "#1A0E0A",
  "background": "#1A0E0A",
  "surface": "#2B1812"
}
```

For `verso-warm`:

```json
"style_overrides": { "primary": "#C0622F", "accent": "#3F8E7C", "background": "#FAF6F1" }
```

For `verso-slate` the page is enough: `"style_overrides": { "background": "#F4F4F4" }`.

A `background` in `deck.json` keeps covers and closing slides filled. Only a `background` on the slide itself turns the fill off.

### Keep them in several decks

Save the old theme under its own name and share the file. `my-warm.json`:

```json
{
  "name": "my-warm",
  "colors": {
    "primary": "#C0622F",
    "secondary": "#E8B26A",
    "classic": "#FAF6F1",
    "accent": "#3F8E7C"
  }
}
```

Run `verso theme add ./my-warm.json` in each deck. The old primary has a contrast of 3.9 to 1 on that page, below the 4.5 of WCAG AA. Text in the brand color is darkened where it needs to be, fills are not.

## Canvas and type

Slides used to reflow with the window, and type scaled with its width up to a limit. Every slide is now laid out on a fixed canvas of 1920x1080 and scaled as a picture, so the editor, the presentation and all exports show the same line breaks.

| Type | Largest size before | v2 |
|------|---------------------|----|
| Slide title | 48px | 52px |
| Text | 19px | 30px |
| Closing title | 80px | 100px |

Type is Inter, shipped with Verso and embedded in exports, instead of the system font. To keep another font, set `typography.body` in a [custom theme](./themes.md#typography-radius-and-fonts).

What to do:

- Larger type means fewer words fit. A slide that is too full is shrunk as a whole, down to 76%. `verso snapshot` reports it as `fitScale`. Cut words or split the slide.
- A slide with little on it gets larger type and is moved towards the middle. `"align": { "vertical": "top" }` turns that off for a slide.
- In a project's `styles.css`, replace `vw`, `vh` and `rem` with `px` at canvas size, or with the [tokens](./design-system.md#tokens). Class names and markup of the layouts have changed too, so check each rule. The built-in styles sit in cascade layers: a plain selector now wins without `!important`.

## Named slots

Blocks used to go into a layout by position: in `two-col` the first half of `content` was the left column. A slide can now name the place:

```json
{
  "id": "plan",
  "layout": "two-col",
  "slots": {
    "left": [{ "type": "text", "text": "Today" }],
    "right": [{ "type": "text", "text": "Tomorrow" }]
  }
}
```

`content` keeps working and renders the same as the slots it maps to. `verso migrate` rewrites a deck, and `verso migrate --dry-run` shows what it would do. Slides whose blocks have `path_include` or `path_exclude` can come out differently on some path. The command names them. See [`verso migrate`](./commands/migrate.md).

## Validation

Rules such as "`two-col` needs an even number of blocks" used to be part of the slide schema, so a slide that broke them could not be loaded. They moved to [`verso validate`](./commands/validate.md), which knows the layouts of your project, custom ones included, and also checks files, links between slides and common design problems.

- `verso build` still stops on errors. `--no-validate` exports anyway.
- Run `verso validate --strict` in CI to fail on warnings as well.
- Code that calls `Slide.parse` from `@starside-io/verso-schema` no longer gets layout errors. Call `validateSlide` or `validateDeck` from `@starside-io/verso-runtime` for those.
