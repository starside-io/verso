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
| It misses or beats a target, a threshold or break-even | `column`, `bar` or `line` with `reference_lines` | A dashed line across the plot. Never fake it with a series that repeats one number, or with words in the title. |
| Actuals versus forecast | `column` or `line` | One series over both, with `forecast_from` set to the first forecast period. It renders lighter, or dashed on a line. Never let a forecast pass for a result. |
| Growth between two periods | `column` with an entry in `growth` | A bracket from one period to the other. It computes the percent change, or the CAGR between years, from the values shown. |
| A bridge with a subtotal | `waterfall` | `"total"` as a value draws the level reached so far: a subtotal in the middle, the result at the end. Highlight the last one to single it out. |

One or two numbers are not a chart. Use the `big-number`, `stats` or `kpi-band` layout.

## Rules

- **One message, one highlight.** `highlight` keeps the subject in color and turns the rest grey. A chart without a highlight usually means the title has no point.
- **The slide title carries the takeaway.** Use the chart's own `title` only when two charts share a slide, to say what each one measures.
- **Always say where the data comes from.** Use the `source` field of the slide by default. The chart has a `source` of its own for the case where two charts on one slide come from different places. `verso validate` accepts either one, so never set both to the same text. Mark estimates and illustrative data as such.
- **A reference line has a short name.** Write only the name in `reference_lines[].label` ("Break-even"). The value is added for you.
- **The chart measures what the title claims.** A title about pace ("losses are speeding up") needs the change per year, not the level. A title about size needs the level, not the growth rate.
- **Color must not judge wrongly.** A waterfall is neutral until you say which direction is good news. See [Colors of a waterfall](#colors-of-a-waterfall).
- **Say the unit** with `unit` and leave it out of the labels. For currencies other than the dollar see [Currencies and units](#currencies-and-units).
- Keep direct value labels on. Do not repeat the numbers in bullets next to the chart: use that space for what they mean.
- Match the chart to the space. A chart with few bars is short and leaves room below it. Pair it with a takeaway column in a one-third layout, or with a `callout` under it, or use the column form.
- Never invent data. If a number is missing, ask, or label the chart as illustrative.

- Read every label in the image. Neither `verso validate` nor `verso snapshot` reports a label that leaves a single word on its second line. Shorten the category.

## A table under a chart

`label_width` makes each bar of a `column` or `stacked-column` chart stand over its own figures. It keeps the width of the row names free to the left of the plot. In one slot, the `body` of `content` or the wide column of a one-third layout:

- set `label_width` on the chart and `width` on the first column of the table to the same value, such as `"25%"`
- give the other columns the rest in equal parts with `"align": "center"`, one per category in the same order: 15% each for five
- set no `y_axis` on the chart, because its labels would take room on the left. The `legend` of a stacked chart is `"top"`
- keep the table to one or two rows with `"density": "compact"`, and write a line of `text` below it instead of a `callout`. Every row, the chart's `title` and a second title line are taken from the height of the bars
- look at the bars in the image. They should span about a fifth of the slide's height (200px) or more. Negative values, small differences and seven or more periods need more than that. If they are flat, drop a row, the line of text or the chart's `title`, or give the chart its own slide

A chart gives way before the text does, so `fitScale` can stay at 1 while the plot is flat. It always spans its column, so the bars stay over their figures. `verso snapshot` warns with "Chart too flat" when the drawing is under 240px high, and below 160px the slide shrinks instead. Treat the warning as a must fix.

When the column labels of the table repeat the chart's categories, the chart leaves out its own row of names and the table header names the bars. `"x_axis": { "show": true }` prints them anyway, and `"show": false` hides them under any column, waterfall, line or area chart.

```json
[
  {
    "type": "chart",
    "kind": "column",
    "categories": ["2026", "2027", "2028", "2029", "2030"],
    "series": [{ "name": "Revenue", "values": [58, 79, 121, 140, 152] }],
    "unit": "$M",
    "label_width": "25%"
  },
  {
    "type": "table",
    "columns": [
      { "label": "$M", "width": "25%" },
      { "label": "2026", "width": "15%", "align": "center" },
      { "label": "2027", "width": "15%", "align": "center" },
      { "label": "2028", "width": "15%", "align": "center" },
      { "label": "2029", "width": "15%", "align": "center" },
      { "label": "2030", "width": "15%", "align": "center" }
    ],
    "rows": [["Cost", "51", "66", "95", "104", "109"], ["Profit", "7", "13", "26", "36", "43"]]
  }
]
```

[The cash slide](patterns.md#cash-and-payback) is a complete example. A `waterfall` has no `label_width`: its bars line up only with a table without row names, whose columns all have the same `width` and are centered. Say what the row holds in `caption`. Under a `line` chart, whose points run from edge to edge, nothing lines up. Then drop the table and keep the direct labels, or put the table beside the chart in a one-third layout. Never put a chart and a table into `split-vertical`: even two rows shrink the slide.

## Colors of a waterfall

Totals carry the brand color. Steps are neutral, dark for a rise and light for a fall, so neither looks like bad news. To say more:

| To say | Write |
| --- | --- |
| Which direction is good news | `"favorable": "decrease"` for cost, churn or losses, `"favorable": "increase"` for revenue, profit or cash. Steps the other way turn red. |
| Which bar the title is about | `"highlight": { "category": "Leases" }`. That bar turns primary and the rest grey. With only totals in the highlight, the steps keep their colors. |
| The color of single bars | `"tones": { "Leases": "accent" }`, by category name. It beats the other two. Use it when one step differs in kind, such as an estimate. |

Set `favorable` whenever the chart mixes good and bad steps. Leave it out when a direction is neither, such as jobs moved between sites. All three are for the waterfall only, apart from `highlight`. In other charts set `tone` on a series.

Mistakes fail validation with a readable message: a series with the wrong number of values, a highlight that does not exist, bars that do not start at zero, a waterfall that does not add up.

## Currencies and units

`unit` is a short string, or an object when the string does not come out right.

| `unit` | 12.5 becomes | Notes |
| --- | --- | --- |
| `"$M"`, `"€M"`, `"£M"`, `"€bn"` | €12.5M | A currency symbol at the start goes before the number. These work: $ € £ ¥ ₹ ₩ ₽ ₺ ₫ ₪ |
| `"US$M"`, `"R$M"`, `"HK$M"` | US$12.5M | One or two capital letters and a dollar sign count as a symbol |
| `"M€"` | 12.5M€ | Anything else goes after the number. Three letters or more get a space: `"CHF"` gives 12.5 CHF |
| `"%"`, `"days"`, `"€/kg"` | 12.5%, 12.5 days, €12.5/kg | |
| `{ "prefix": "CHF ", "suffix": "M" }` | CHF 12.5M | For letter codes before the number. Spaces are kept, so write them |
| `{ "suffix": " M€" }` | 12.5 M€ | Number, space, unit, as many European readers expect |
| `{ "prefix": "€", "suffix": "M", "decimals": 1 }` | €12.5M | `decimals` (0 to 4) fixes the places, so that 12 shows as 12.0 |

- Do not write `"CHF M"` or `"EUR M"`: the chart prints "12.5 CHF M".
- State the scale once. With `"€M"` the value is 12.5, not 12500000. With `"€"` alone, values from 10,000 on are shortened by themselves (€25K).
- Numbers keep the English format (1,250.5) in every currency. `y_axis` and `x_axis` take their own `unit` in the same forms.
- Cells of a `table`, and figures in cards and driver trees, are text. Write "€12.5M" there in full, in the same form as the charts, or put the unit in the column label ("€M") and plain numbers in the cells.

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
  "highlight": { "series": "Cloud" }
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
  "annotations": [{ "category": "2025", "text": "+53% in one year" }]
}
```

Volume over time:

```json
{
  "type": "chart",
  "kind": "area",
  "categories": ["Q1", "Q2", "Q3", "Q4"],
  "series": [{ "name": "Orders per day", "values": [8200, 9100, 14100, 18600] }]
}
```

Results against a break-even:

```json
{
  "type": "chart",
  "kind": "line",
  "categories": ["Week 2", "Week 6", "Week 10", "Week 14", "Week 18", "Week 22"],
  "series": [{ "name": "Pilot stores", "values": [22, 41, 58, 71, 92, 104] }],
  "reference_lines": [{ "value": 90, "label": "Break-even" }],
  "y_axis": { "label": "Orders per store per day" }
}
```

A bridge with a subtotal:

```json
{
  "type": "chart",
  "kind": "waterfall",
  "categories": ["Price", "Delivery fee", "Revenue per order", "Goods", "Courier", "Margin per order"],
  "series": [{ "name": "Per order", "values": [41, 3, "total", -29, -9.5, "total"] }],
  "unit": "$",
  "highlight": { "category": "Margin per order" }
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
  "unit": "$M"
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
  "unit": "%"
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
  "highlight": { "category": "Direct sales" }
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
  "highlight": { "category": "India" }
}
```
