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
| Before and after | `content` with one `table`: today, doing nothing, target. Not two tables in `compare` |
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

Measured with `verso snapshot` as the most that keeps `fitScale` at 1 under a **two-line title**, with a source and a footer, in the built-in themes. A one-line title leaves room for about one row more. Do not plan on it: a title a few characters too long for one line fits on one again as soon as the slide is shrunk, so the image shows one line while `fitScale` is below 1. Count on two lines unless the title is well inside the limit below. Longer words or narrower columns wrap sooner, so the snapshot has the last word. Count lines, not rows: one cell that wraps makes its whole row taller.

| Slide | Fits | With a line of text or a `callout` below |
| --- | --- | --- |
| `table`, one line per row | 8 rows | 6 rows |
| `table`, two lines per row | 5 rows | 4 rows |
| `table`, three lines per row | 4 rows | 3 rows |
| `table` with `"density": "compact"` | 11 rows | 9 rows |
| `table` in the wide column of a one-third layout | | 4 rows |
| `driver-tree`, three levels | 6 end nodes | 4 end nodes |
| `driver-tree`, four levels | 5 end nodes | 4 end nodes |
| `gantt` with a `legend` | 9 rows | 7 rows |
| `gantt` without a `legend` | 10 rows | 8 rows |
| `matrix` in a one-third layout | 8 items | 8 items |
| `chart` | 12 categories | 12 categories: the chart gives way, the text does not |
| `chart` with a compact `table` below it, in `content` | 2 table rows | 1 table row and a line of text, not a `callout` |
| `compare`, a table on each side | 4 rows | 3 rows and a sentence |
| `compare`, bullets on each side | 5 bullets of two lines | |
| `executive-summary` | 4 findings with one line each, or 3 with two lines | |
| `kpi-band` with a heading and bullets in `body` | 3 bullets | 2 bullets |
| `kpi-band` with a `table` in `body`, one line per row | 2 rows, or 4 compact | 1 row, or 3 compact |
| Wide column of a one-third layout, `table` with two lines per row and a total | 2 rows and the total, or 3 compact | the same, with one sentence |
| Narrow column of a one-third layout, after its heading | 3 short paragraphs, or 2 and 4 bullets, or 1 and 5 bullets | |
| `roadmap`, a gate line and bullets per column | 7 bullets of one line, or 4 of two lines | |
| `quad` | a header with three lines of text, or with 2 bullets, not both | |
| `swot` | 2 bullets of one line in each box, or 3 under a one-line title | |
| `icon-grid` | 8 cells with one sentence | |
| `bento` | 4 supporting tiles | |
| `agenda` | 6 items, or 9 to 12 in two columns | |

In the rows for `kpi-band` with a table and for two-line rows in a one-third layout, the number is one row below the measured maximum, because there the last row fits only with a few pixels to spare.

**One-line titles.** Up to 60 characters fit on one line at full size in every layout with the title at the top, in all built-in themes. Between 60 and 75 it depends on the letters: capitals, digits and "m" or "w" are wide. Larger titles hold less: `callout-banner` 35, `title-only` 30, `full-image` and `picture-fill` 27, `author` 25, `section` and `closing` 22, `hero` 20, `cover` 18, `chapter` 16. There a second line is part of the design.

**Compact tables** (`"density": "compact"`) win one or two rows wherever a table shares the slide with something else.

Every box of a tree has the same height, with or without a `delta`, so deltas cost no room. Still put them on the marked path only, and explain them in the title.

## Index

<!-- insert: layout-index -->

<!-- insert: layouts -->

## Aliases

Kept so that older decks still render. Do not use them in new slides.

<!-- insert: layout-aliases -->
