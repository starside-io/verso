# Charts

The `chart` block draws inline SVG in the theme colors, so it looks the same in the viewer, PDF, HTML and PNG. Put it in any slot that accepts any block. `content`, `one-third-left` and `one-third-right` give it the most room.

## Which kind for which message

Write the slide title first. Its verb picks the chart.

| The title says | Kind | Notes |
| --- | --- | --- |
| A is bigger than B | `bar` | Best with long labels. Add `"sort": "desc"` unless the order means something. |
| It grew or fell, over a few periods | `column` | Up to about 12 periods. |
| It grew or fell, over many periods or for several series | `line` | Up to 5 series. Highlight the one the title is about. |
| Volume built up over time | `area` | Several series are stacked. |
| The mix changed over time | `stacked-column` | Put the most important series first, on the baseline. |
| The mix differs between groups | `stacked-bar` | Use percentages that add up to 100. |
| One part dominates the whole | `donut` | Up to 6 slices. With more, use `bar`. |
| This is how we got from X to Y | `waterfall` | The steps must add up to the total. |
| Two things move together | `scatter` | Name both axes. |

One or two numbers are not a chart. Use the `big-number`, `stats` or `kpi-band` layout.

## Rules

- **One message, one highlight.** `highlight` keeps the subject in color and turns the rest grey. A chart without a highlight usually means the title has no point.
- **The slide title carries the takeaway.** Use the chart's own `title` only when two charts share a slide, to say what each one measures.
- **Always give a `source`**, and mark estimates and illustrative data as such.
- **Say the unit** with `unit` and leave it out of the labels.
- Keep direct value labels on. Do not repeat the numbers in bullets next to the chart: use that space for what they mean.
- Match the chart to the space. A `bar` or `stacked-bar` chart with two or three bars is short: put it in a one-third layout with a text beside it, or use the column form. On its own in `content` it leaves half the slide empty.
- Never invent data. If a number is missing, ask, or label the chart as illustrative.

Mistakes fail validation with a readable message: a series with the wrong number of values, a highlight that does not exist, bars that do not start at zero, a waterfall that does not add up.

## Fields

<!-- insert: chart-fields -->

## Examples

<!-- insert: chart-examples -->

A trend with one series in focus:

```json
{
  "type": "chart",
  "kind": "line",
  "categories": ["2021", "2022", "2023", "2024", "2025"],
  "series": [
    { "name": "Cloud", "values": [27, 36, 45, 54, 63] },
    { "name": "On-premise", "values": [57, 48, 39, 31, 24] }
  ],
  "unit": "%",
  "highlight": { "series": "Cloud" },
  "source": "Annual reports 2021 to 2025"
}
```

Growth over a few periods, with a note:

```json
{
  "type": "chart",
  "kind": "column",
  "categories": ["2023", "2024", "2025"],
  "series": [{ "name": "Revenue", "values": [58, 79, 121] }],
  "unit": "$M",
  "highlight": { "category": "2025" },
  "annotations": [{ "category": "2025", "text": "+53% in one year" }],
  "source": "Company filings, 2025"
}
```

Volume over time:

```json
{
  "type": "chart",
  "kind": "area",
  "categories": ["Q1", "Q2", "Q3", "Q4"],
  "series": [{ "name": "Orders per day", "values": [8200, 9100, 14100, 18600] }],
  "source": "Order system, 2025"
}
```

A mix that changes over time:

```json
{
  "type": "chart",
  "kind": "stacked-column",
  "categories": ["2023", "2024", "2025"],
  "series": [
    { "name": "Subscriptions", "values": [29, 48, 81] },
    { "name": "Services", "values": [18, 20, 26] }
  ],
  "unit": "$M",
  "source": "Company filings, 2025"
}
```

A mix that differs between groups:

```json
{
  "type": "chart",
  "kind": "stacked-bar",
  "categories": ["Enterprise", "Small business"],
  "series": [
    { "name": "Multi-year", "values": [58, 12] },
    { "name": "Annual", "values": [33, 39] },
    { "name": "Monthly", "values": [9, 49] }
  ],
  "unit": "%",
  "source": "Contract database, January 2026"
}
```

A share of a whole:

```json
{
  "type": "chart",
  "kind": "donut",
  "categories": ["Direct sales", "Partners", "Marketplace"],
  "series": [{ "name": "Revenue by channel", "values": [54, 31, 15] }],
  "unit": "%",
  "highlight": { "category": "Direct sales" },
  "source": "Sales ledger, 2025"
}
```

A relationship:

```json
{
  "type": "chart",
  "kind": "scatter",
  "points": [
    { "x": 21, "y": 24, "size": 110, "label": "India" },
    { "x": 9, "y": 16, "size": 90, "label": "Brazil" },
    { "x": 4, "y": 11, "size": 120, "label": "Germany" }
  ],
  "x_axis": { "label": "Revenue growth", "unit": "%" },
  "y_axis": { "label": "Operating margin", "unit": "%" },
  "highlight": { "category": "India" },
  "source": "Country accounts, 2025"
}
```
