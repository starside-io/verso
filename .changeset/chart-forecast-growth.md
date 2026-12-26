---
"@starside-io/verso-schema": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-build": minor
"@starside-io/verso-cli": patch
---

Charts say more, and nothing collides.

- `forecast_from` names the first forecast category. Marks from there on are light with an outline (dashed on lines), behind a divider, and "2027" is printed as "2027F".
- `growth` draws a bracket between two categories. Without a `label` it prints the percent change, or the CAGR between years.
- `reference_lines` are neutral by default and take a `tone`. Their names never sit on a mark, value labels move out of the way, and the value is not repeated when the label contains it.
- `x_axis.label` names the category axis on every chart that has one.
- Waterfall totals carry the brand color, steps are quieter, and falls have a red of their own. A `"total"` in the middle is drawn as a subtotal. Highlight the last total to single it out.
- Axes end at the round number beyond the data, `gridlines: false` keeps the baseline, notes take the color of their mark, and values use a true minus sign. A zero in `$M` reads `$0`.
- Chart titles have one style everywhere.

`verso snapshot` measures ink: `fillRatio` is now the share of the content area covered by text, pictures and marks, so stretched cards and rows no longer count as filled. Numbers are lower than before and the warning starts at 0.15. A new warning reports lists whose one-line items were pulled apart.

Every layout example was rewritten around one company and one set of figures, with charts, tables, sources and local artwork.
