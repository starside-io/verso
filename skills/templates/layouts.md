# Layouts

Every layout, with its slots and a complete example slide. The same data comes from `verso layouts --json` (list) and `verso layouts <name> --json` (one layout with its example), which also include the custom layouts of a project.

How to use an example: copy it, change `id`, then replace every piece of text and data. The slot structure is the part to keep.

## Pick by content shape

| The slide has to show | Look at |
| --- | --- |
| The whole argument on one slide, after the cover | `executive-summary`, or `kpi-band` when three figures say it |
| A ranking, trend, mix or bridge | `content`, `one-third-left` or `one-third-right` with a `chart` block |
| One number | `big-number` |
| Two to four numbers | `stats`, or `kpi-band` when they need a comment |
| Two options | `compare` |
| Several options on several criteria | `content` or `split-vertical` with a `table` block |
| Options scored by judgement on several criteria | `content` with a `table` of Harvey balls |
| Options placed on two criteria | `one-third-right` with a `matrix` block |
| Which driver explains a metric | `content` with a `driver-tree` block |
| Risks | `content` with a `table`: risk, value at stake, trigger, response, owner |
| What is to be approved | `content` with a `table`: item, amount, date, condition, owner |
| Four parallel items, but not risks | `quad` |
| Three parallel items with some depth | `three-col` |
| Many short items | `icon-grid` |
| One main item and a few supporting ones | `bento` |
| Steps in order | `process` |
| Dated milestones with one line each | `timeline` |
| Phases or quarters with a list, a gate or a budget each | `roadmap` |
| Overlapping activities and what waits for what | `content` with a `gantt` block |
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

A phase with a gate, a budget or a list belongs in `roadmap`, not in `timeline`. For that slide and for tables of risks, gates and decisions, see [patterns.md](patterns.md).

## Index

<!-- insert: layout-index -->

<!-- insert: layouts -->

## Aliases

Kept so that older decks still render. Do not use them in new slides.

<!-- insert: layout-aliases -->
