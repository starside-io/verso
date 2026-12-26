# Footer and source line

## Footer

A row in the bottom margin of every slide. Add `footer` to `deck.json` to turn it on:

```json
{
  "title": "Network review",
  "footer": {
    "page_format": "n / total",
    "text": "{{deckTitle}}, confidential",
    "logo": "assets/logo.svg",
    "section": true
  },
  "slide_order": ["cover", { "type": "section", "id": "why", "title": "Why now" }, "cost"]
}
```

| Field | Default | |
|-------|---------|---|
| `page_number` | `true` | Position in the active path, on the right. |
| `page_format` | `"n"` | `"n"` or `"n / total"`. |
| `text` | | Free text on the left. [Variables](./variables.md) are substituted. |
| `logo` | | Image left of the text, a URL or a file under `assets/`. Drawn 32px high. |
| `section` | `false` | Title of the section marker the slide falls under. |

`"footer": {}` shows just the page number.

The footer is not drawn on `cover`, `section`, `chapter`, `closing`, `full-image` and `picture-fill`. Set `"hide_footer": true` on any other slide to leave it out there.

Footer and [watermark](./watermark.md) share the row and make room for each other.

## Source line

Say where the facts on a slide come from with `source`:

```json
{
  "id": "cost",
  "layout": "two-col",
  "title": "Fixed site cost drives the gap to peers",
  "source": "Annual reports 2025; team analysis"
}
```

It is printed in small type at the bottom of the content area, above the footer, as "Source: Annual reports 2025; team analysis". The prefix is left out when the text already starts with "Source" or "Note", or with a footnote number ("1 Excludes one-offs"). Inline formatting and links work.

Charts have a `source` of their own. Use it only when two charts on one slide come from different places. `verso validate` warns when a slide with a chart or table has neither.

In the editor, the footer is in **Deck**, and the source line and `hide_footer` are in the Inspector.
