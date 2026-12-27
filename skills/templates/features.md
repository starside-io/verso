# Slide fields, footer and other features

The slide fields, `source` and the footer belong in every business deck. The rest is for when the user asks for something it solves.

## Slide fields

<!-- insert: slide-fields -->

### Source

Every slide that shows data says where the data comes from, in `source`:

```json
{
  "id": "cost",
  "title": "Fixed site cost drives the gap to peers",
  "layout": "big-number",
  "slots": {
    "number": [{ "type": "heading", "level": 1, "text": "$1.40" }],
    "body": [{ "type": "text", "text": "more per parcel than the best competitor" }]
  },
  "source": "Annual reports 2025; team analysis"
}
```

- Use the slide field. Do not write the source as a text block, and do not hide it in `notes`.
- A chart has a `source` of its own, for two charts from different places on one slide. `verso validate` accepts it alone as well, but the slide field is the default.
- For invented numbers write "Illustrative data".
- For an invented quote put "(illustrative)" at the end of its `attribution` and leave `source` out: "Site reliability engineer (illustrative)". Otherwise the slide prints "Source: Illustrative quote".
- A text that starts with "Source", "Note" or a footnote number is printed as it is, without the prefix.

### Kicker

`header` is the section tracker: all slides of one part carry the same words ("Why customers leave"), and the words change when the part changes. Three to five parts are enough for most decks. Use it on every content slide or on none.

- The cover's `header` names the occasion ("Board meeting, 12 March"). An agenda and dividers need none.
- The executive summary and the decision stand outside the argument, so they may carry their own word, "Recommendation" and "Decision". These two do not count toward the three to five parts.
- Everything between them belongs to a part. A plan, its gates and its risks are one part ("Plan and control"), not three.

`verso validate` warns when nearly every slide has its own words.

## Footer

`footer` in `deck.json` draws a row at the bottom of every slide. Set it on every business deck. `"footer": {}` is enough for page numbers.

```json
{
  "title": "Network redesign",
  "theme": "verso-executive",
  "footer": { "text": "Meridian Parcel, board meeting", "page_format": "n / total" },
  "slide_order": ["cover"]
}
```

<!-- insert: footer-fields -->

Covers, dividers, closings and full-bleed pictures leave it out by themselves. `hide_footer` on a slide does the same for a slide of your choice. When `header` already names the part of the deck, leave `section` off.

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

An `agenda` slide without slots lists the sections, or the slide titles when there are none. Markers group slides in the editor and feed the agenda and the footer's `section`. They draw nothing themselves and do not count as slides. Rely on markers by default: the agenda then follows every change of `slide_order`, and `agenda_current` can name a section by its id. Give the markers the same words as the `header` of their slides, and leave out a marker for the summary. Write the items by hand (one `bullets` block in `items`) only when the agenda says something the deck does not know, such as a speaker or a time, or groups the parts differently. A hand-written list goes stale, so compare it with the final order. Up to six items fit in one column, from nine on they take two. Seven or eight shrink the slide: merge parts.

For a visible divider add a slide with the `section` or `chapter` layout.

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

Put files in `assets/` and refer to them as `assets/<file>`. Remote URLs work, but they need a connection when the deck is exported. Never invent an image URL. When there is no real picture, draw one: an SVG file in `assets/` works as an `image` in every export. [patterns.md](patterns.md#pictures-you-draw-yourself) says how. Or choose a layout without a picture.

## Project styles and custom code

`styles.css` in the project folder is added to every page and export. [themes.md](themes.md#project-css) lists what it can change. `verso.config.ts` registers custom layouts and blocks, and `verso new layout <name>` scaffolds one. Try the built-in layouts first: a custom one is code somebody has to maintain.
