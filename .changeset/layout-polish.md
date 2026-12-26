---
"@starside-io/verso-layouts": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-schema": minor
"@starside-io/verso-themes": patch
"@starside-io/verso-core": patch
---

A second pass over the look of every layout and chart.

Layouts:

- `timeline` hangs milestones above and below one central line that ends at the last of them. `process` uses full-height tiles with large step numbers. `quad` is a cross of hairlines with an icon or number per cell.
- `roadmap` lanes can be named: put a heading before the blocks of each period. Without headings the labels stay Q1, Q2 and so on.
- `kpi-band` enlarges its figures when only a sentence follows them. `stats` and `kpi-band` line up label, figure and change across cells, and a second heading in a card stays small.
- A card or callout alone in the narrow column of an asymmetric split is a full-height sidebar.
- `quote` puts its title where every other title sits. `cover` and `closing` are a pair: filled, with an ornament in theme colors. `cover` takes a picture in the new `image` slot.
- Text and lists share their first baseline across columns, and equal lists share their rules. Tables in columns keep natural row heights.

Charts:

- Charts span their column at any height, and stay legible in narrow cards.
- New `reference_lines`: labelled dashed lines for a target, a budget or break-even.
- `y_axis.label` is drawn on every chart with a value axis. Axes stop closer to the data, and ticks drop decimals they do not need.
- A waterfall with a highlight keeps rises and falls apart. A note on a line chart marks the point of the highlighted series, and notes use the free space next to them before they wrap.

Blocks and themes:

- An `svg` block without a size fills the width it is given, and scales down when the height runs out.
- Table cells keep normal hyphens; only digits use tabular spacing.
- Muted text and card tints are stronger in the built-in themes, `verso-forest` most of all.
