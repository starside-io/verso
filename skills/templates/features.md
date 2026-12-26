# Other features

Most decks need none of these. Offer them when the user asks for something they solve.

## Slide fields

| Field | Use |
| --- | --- |
| `id` | Same as the filename. Lowercase words with hyphens. |
| `header` | Short label above the title, such as the part of the deck. |
| `title` | The takeaway, as a sentence. |
| `layout`, `slots` | See [layouts.md](layouts.md). |
| `notes` | Speaker notes. Put detail and sources here instead of on the slide. |
| `omit_from_agenda` | `true` keeps the slide out of an automatic agenda. Use it on the cover, the agenda and the closing. |
| `align` | `{ "horizontal": "left", "vertical": "top" }`. Layouts have good defaults, leave it out unless a snapshot looks wrong. |
| `transition` | See below. |
| `path_include`, `path_exclude` | See [path-branching.md](path-branching.md). |
| `style_overrides` | See [themes.md](themes.md). |

<!-- design-system: refresh after merge (footer, page numbers and the per-slide source line) -->

## Agenda and sections

`slide_order` can hold section markers between slide ids:

```json
{
  "title": "Network redesign",
  "slide_order": [
    "cover",
    "agenda",
    { "type": "section", "id": "case", "title": "Why change" },
    "cost-gap"
  ]
}
```

An `agenda` slide without slots lists the sections, or the slide titles when there are none. Markers group slides in the editor and draw nothing themselves. For a visible divider add a slide with the `section` or `chapter` layout.

## Variables

`{{name}}` in any text is replaced when the deck renders. Built in: `{{date}}`, `{{time}}`, `{{deckTitle}}`, `{{pathId}}`. Declare others in `deck.json` as `"variables": { "client": "Acme" }`. Unknown names stay as they are, so look for leftover braces in the snapshot.

## Transitions

`"transition": "fade"` on a slide animates it in while presenting. Names:

<!-- insert: transitions -->

Use none, or one quiet transition for the whole deck. Exports to PDF and PNG are not affected.

## Watermark

```json
{
  "title": "Network redesign",
  "watermark": { "text": "DRAFT", "position": "bottom-right", "opacity": 0.2 },
  "slide_order": ["cover"]
}
```

Positions: `bottom-left`, `bottom-center`, `bottom-right`. It is stamped on every slide.

## Presenting

`verso dev` serves the deck. Arrow keys and space move through it, `?mode=speaker` shows notes, a timer and the next title, and dragging the mouse draws a laser trail.

## Images

Put files in `assets/` and refer to them as `assets/<file>`. Remote URLs work, but they need a connection when the deck is exported. Never invent an image URL. When there is no real picture, choose a layout without one.

## Project styles and custom code

`styles.css` in the project folder is added to every page and export. `verso.config.ts` registers custom layouts and blocks, and `verso new layout <name>` scaffolds one. Try the built-in layouts first: a custom one is code somebody has to maintain.
