# Layouts

Every layout, with its slots and a complete example slide. The same data comes from `verso layouts --json` (list) and `verso layouts <name> --json` (one layout with its example), which also include the custom layouts of a project.

How to use an example: copy it, change `id`, then replace every piece of text and data. The slot structure is the part to keep.

## Pick by content shape

| The slide has to show | Look at |
| --- | --- |
| A ranking, trend, mix or bridge | `content`, `one-third-left` or `one-third-right` with a `chart` block |
| One number | `big-number` |
| Two to four numbers | `stats`, or `kpi-band` when they need a comment |
| Two options | `compare` |
| Several options on several criteria | `content` or `split-vertical` with a `table` block |
| Four parallel items | `quad` |
| Three parallel items with some depth | `three-col` |
| Many short items | `icon-grid` |
| One main item and a few supporting ones | `bento` |
| Steps in order | `process` |
| Dated events | `timeline` |
| Work per quarter | `roadmap` |
| Evidence in someone's words | `quote` |
| The decision, the deadline, the warning | `callout-banner` |

## Rules for slots

- A slide has `slots`, an object from slot name to a list of blocks. Slot names differ per layout, so look them up.
- Slots marked "any" accept every block. That is how a chart or table gets into almost any layout.
- In `quad`, `icon-grid`, `bento`, `kpi-band`, `process` and `roadmap`, one block is one cell. Put a heading and its text in one `card`. In `stats` and `timeline`, every heading starts a new cell, and all blocks up to the next heading belong to it.
- Give all cells of a row the same structure and the same number of lines. In `process`, `quad`, `roadmap`, `kpi-band` and other grids, one cell with three lines beside cells with one looks like a mistake.
- Heading levels only set a size: 1 and 2 are 40px, 3 is 34px. Where a layout draws a heading as a figure or a label, the level makes no difference: `stats`, `big-number`, `timeline`, the cards of `kpi-band`, the first tile of `bento`. In all other layouts, a level 1 heading is an ordinary heading, not a large number.
- `title` and `header` are fields of the slide, not blocks. `title` holds the takeaway, `header` is a short label above it.
- Older slides use a flat `content` list that fills the slots by position. It still works. Do not use it for new slides, and convert old decks with `verso migrate`.

A timeline step can hold more than a sentence. Text plus a short list works well when the steps are phases with gates:

```json
{
  "id": "phases",
  "header": "Delivery",
  "title": "Each phase releases money only after its gate is passed",
  "layout": "timeline",
  "slots": {
    "steps": [
      { "type": "heading", "level": 3, "text": "Q2: Pilot" },
      { "type": "text", "text": "**Gate:** go-live in 30 days" },
      { "type": "bullets", "items": ["60 new accounts", "Current team", "$0.4M"] },
      { "type": "heading", "level": 3, "text": "Q3: Scale" },
      { "type": "text", "text": "**Gate:** churn below 12%" },
      { "type": "bullets", "items": ["All new accounts", "5 specialists", "$0.9M"] },
      { "type": "heading", "level": 3, "text": "Q4: Extend" },
      { "type": "text", "text": "**Gate:** budget review" },
      { "type": "bullets", "items": ["Stalled accounts", "Same team", "$0.6M"] }
    ]
  },
  "source": "Illustrative data"
}
```

## Index

<!-- insert: layout-index -->

<!-- insert: layouts -->

## Aliases

Kept so that older decks still render. Do not use them in new slides.

<!-- insert: layout-aliases -->
