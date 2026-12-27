---
"@starside-io/verso-schema": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-build": patch
"@starside-io/verso-editor": minor
"@starside-io/verso-cli": minor
---

Add the staples of a strategy deck.

- Harvey balls: `:harvey-0:`, `:harvey-25:`, `:harvey-50:`, `:harvey-75:` and `:harvey-100:` in table cells and in every other field with inline formatting. A level that does not exist is an error in a table.
- `matrix` block: a 2x2 with named axes, quadrant names and items placed from 0 to 1. Labels pick a side where they touch neither a dot nor another label.
- `gantt` block: workstreams with bars and milestones on a time scale, a today line and a legend.
- `driver-tree` block: a metric broken down into its drivers over up to four levels, with values, deltas and operators.
- `executive-summary` layout: a governing statement, three or four numbered findings and an optional panel for the ask.

The block types `matrix`, `gantt` and `driver-tree` are now reserved: a custom component registered under one of these names replaces the built-in one.
