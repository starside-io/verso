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

## How much fits

Measured with `verso snapshot` as the most that keeps `fitScale` at 1 under a **two-line title**, with a source and a footer, in the built-in themes. Under a one-line title there is room for about one row more. Longer words or narrower columns wrap sooner, so the snapshot has the last word. Count lines, not rows: one cell that wraps makes its whole row taller.

| Slide | Fits | With a line of text or a `callout` below |
| --- | --- | --- |
| `table`, one line per row | 8 rows | 6 rows |
| `table`, two lines per row | 5 rows | 4 rows |
| `table`, three lines per row | 4 rows | 3 rows |
| `table` with `"density": "compact"` | 11 rows | 9 rows |
| `table` in the wide column of a one-third layout | | 4 rows |
| `driver-tree`, three levels, values only | 7 end nodes | 6 end nodes |
| `driver-tree`, three levels, a `delta` on every box | 5 end nodes | 4 end nodes |
| `driver-tree`, four levels, values only | 5 end nodes | 4 end nodes |
| `driver-tree`, four levels, a short `delta` ("+$2M") on every box | 5 end nodes | 4 end nodes |
| `gantt` | 10 rows | 7 rows, or 8 without a `legend` |
| `matrix` in a one-third layout | 8 items | 8 items |
| `chart` | 12 categories | 12 categories: the chart gives way, the text does not |
| `chart` with a `table` below it, in `content` | 4 table rows | 3 table rows |
| `compare`, a table on each side | 4 rows | 3 rows and a sentence |
| `compare`, bullets on each side | 5 bullets of two lines | |
| `executive-summary` | 4 findings with one line each, or 3 with two lines | |
| `kpi-band` with a heading and bullets in `body` | 4 bullets | 2 bullets |
| Narrow column of a one-third layout, after its heading | 3 short paragraphs, or 2 and 4 bullets, or 1 and 5 bullets | |
| `roadmap`, a gate line and bullets per column | 7 bullets of one line, or 4 of two lines | |
| `quad` | a header with three lines of text, or with 2 bullets, not both | |
| `swot` | 3 bullets of one line in each box | |
| `icon-grid` | 8 cells with one sentence | |
| `bento` | 4 supporting tiles | |
| `agenda` | 6 items, or 9 to 12 in two columns | |

In a four-level tree a delta that wraps ("+$2M against plan") costs another row. Put a delta on the marked path only and explain it in the title.

## Index

<!-- insert: layout-index -->

<!-- insert: layouts -->

## Aliases

Kept so that older decks still render. Do not use them in new slides.

<!-- insert: layout-aliases -->
