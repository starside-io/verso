---
"@starside-io/verso-schema": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-build": minor
"@starside-io/verso-editor": patch
---

Fix what a second review of a board deck found.

- Bodies start on one line under the title in every layout. Free height goes into larger type first, then into the rows of tables, lists, agendas and trees. Only a very short body still moves down.
- Bar charts with the same categories share the height of their rows, column charts their baseline. A reference line no longer runs through a value label.
- Compact value labels ("36.0K", "35.4K") share their precision, and a highlighted forecast keeps most of its color.
- A chart always spans its column, however little height it gets. `verso snapshot` warns with "Chart too flat" below 240px. `x_axis.show: false` hides the category names, and a table below with the same column labels does so by itself when `label_width` is set.
- Callouts fill their width and keep their size across a deck.
- In a table with a tinted row the rules are as wide as the band. The header rule of a table sits level with the heading next to it.
- Figures in `kpi-band` have the same padding above and below. A short ask in `executive-summary` gets a box of its own height.
- Short ranges such as "61% to 76%" stay on one line.
