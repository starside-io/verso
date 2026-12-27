# Blocks

A slide fills the slots of its layout with **blocks**. Each block has a `type` and fields specific to that type. Older slides list the same blocks in a flat `content` array, see [layouts.md](./layouts.md).

The reference below is generated from the block catalog in `@starside-io/verso-runtime`. `verso blocks` prints the same data in the terminal, see [verso blocks](./commands/blocks.md). To register your own block, see [Custom blocks](#custom-blocks).

<!-- generated:block-index:start -->

| Block | Category | Use it for |
| --- | --- | --- |
| [`heading`](#heading) | Text | Naming a column, group or step, or showing a figure at display size in a stat layout. |
| [`text`](#text) | Text | One or two sentences that explain a figure, a picture or a heading. |
| [`bullets`](#bullets) | Text | Three to five parallel points that support the slide title. |
| [`quote`](#quote) | Text | The words of a customer, employee or expert are the evidence. |
| [`table`](#table) | Data | Several items compared on several criteria, or figures people will look up. |
| [`chart`](#chart) | Data | The slide title makes a claim about numbers: a ranking, a trend, a mix, a bridge. |
| [`matrix`](#matrix) | Data | Sorting options by judgement on two criteria, such as value against ease, to say which come first. |
| [`gantt`](#gantt) | Data | Activities overlap or wait for each other, and the audience has to see when each one runs. |
| [`driver-tree`](#driver-tree) | Data | Showing which driver explains a result, or where a target has to come from. |
| [`image`](#image) | Media | A photo, screenshot or map that is itself the evidence. |
| [`code`](#code) | Media | A technical audience needs to read the exact snippet. |
| [`embed`](#embed) | Media | A video or prototype is shown live, from the browser. |
| [`card`](#card) | Containers | One discrete, named unit in a grid layout: a metric, an option, a segment. |
| [`panel`](#panel) | Containers | Setting one side or band of a slide apart from the rest. |
| [`callout`](#callout) | Decoration | The one caveat, condition or implication the audience must not miss. |
| [`badge`](#badge) | Decoration | Labelling a category that repeats across cards, such as a region or a phase. |
| [`icon`](#icon) | Decoration | A single large glyph that anchors a cell in icon-grid or quad. |
| [`accent-bar`](#accent-bar) | Decoration | Marking the start of the key column or statement, once per slide. |
| [`divider`](#divider) | Decoration | Separating two groups of blocks that share a column. |
| [`svg`](#svg) | Custom markup | A diagram that no chart, table or layout can express, such as a system map. |
| [`html`](#html) | Custom markup | A one-off arrangement of text that no layout or block offers. |

<!-- generated:block-index:end -->

## Common fields

Every block accepts these optional fields. Colors are described in [themes.md](./themes.md), paths in [path-branching.md](./path-branching.md).

<!-- generated:common-fields:start -->

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `id` | `string` |  | Stable id. Rarely needed. |
| `path_include` | `string[]` |  | Show the block only in these paths. |
| `path_exclude` | `string[]` |  | Hide the block in these paths. Wins over path_include. |
| `style_overrides` | `{ primary?: string, secondary?: string, classic?: string, accent?: string, surface?: string, muted?: string, background?: string, foreground?: string }` |  | Color overrides for this block only. |
| `align` | `{ horizontal?: "left" \| "center" \| "right", vertical?: "top" \| "middle" \| "bottom", title?: { horizontal?: "left" \| "center" \| "right", vertical?: "top" \| "middle" \| "bottom" }, content?: { horizontal?: "left" \| "center" \| "right", vertical?: "top" \| "middle" \| "bottom" } }` |  | Alignment override. Most layouts ignore it, cards use it. |

<!-- generated:common-fields:end -->

## Inline formatting

Human-written text fields accept a small set of Markdown markers:

| Write | Get |
|-------|-----|
| `**bold**` | Bold |
| `*italic*` or `_italic_` | Italic |
| `` `code` `` | Inline code |
| `[label](https://example.com)` | Link |
| `~~old~~` | Strikethrough |
| `==key figure==` | Highlight in the theme accent color |
| `:harvey-75:` | A Harvey ball, filled to 0, 25, 50, 75 or 100 percent |
| `\*` | A literal `*`. A backslash escapes any punctuation. |
| A line break (`\n` in JSON) | A line break |

```json
{ "type": "text", "text": "Margin is up ==**2.1 pts**==, see the [full model](https://example.com/model)." }
```

It applies to: slide `title` and `header` in the built-in layouts, `heading` / `text` / `callout` / `badge` text, `bullets` items (nested ones too), `quote` text and attribution, `image` captions, `card` headers, and `table` cells, column labels and captions. It does not apply to `code` sources, `alt` text or other attributes. The agenda built from slide titles and the speaker view's next-slide title show them without the markers.

Notes:

- Harvey balls take the size of the text around them. In a `table`, a column that holds little else is centered. A level that does not exist, such as `:harvey-60:`, is an error in a table cell and stays text elsewhere.
- Everything else is escaped. HTML typed into a text field shows up as text. Use the [`html` block](#html) for markup.
- Links may be `http:`, `https:`, `mailto:`, relative, or `#hash`. Anything else is shown as plain text. Absolute links open in a new tab.
- Markers need text right next to them, so `2 * 3 * 4` and `snake_case_name` stay as they are.
- `{{variables}}` work inside markers. As the first part of a link target they need a fixed prefix: `[site](https://{{host}})` works, `[site]({{url}})` does not. Write `\\{{key}}` in JSON to show the braces literally.

## Reference

<!-- generated:blocks:start -->

### `heading`

A line of display text in one of three sizes.

**Use it for:** Naming a column, group or step, or showing a figure at display size in a stat layout.  
**Avoid when:** It would repeat the slide title. Put the message in the title field instead.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `string` | required | The heading. Takes inline formatting. |
| `level` | `1 \| 2 \| 3` | `2` | 1 is the largest and suits figures, 2 names columns, 3 names cells and steps. |

```json
{ "type": "heading", "level": 3, "text": "What drove the result" }
```

```json
{ "type": "heading", "level": 1, "text": "$19M" }
```

### `text`

A paragraph.

**Use it for:** One or two sentences that explain a figure, a picture or a heading.  
**Avoid when:** It runs past three lines. Cut it, or move the detail to the speaker notes.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `string` | required | The paragraph. Takes inline formatting and line breaks. |

```json
{ "type": "text", "text": "Three automated hubs reach **96% of customers** within one day." }
```

### `bullets`

A bulleted list with up to two levels and optional icons as markers.

**Use it for:** Three to five parallel points that support the slide title.  
**Avoid when:** The items are numbers (chart or stat layout), a sequence (process or timeline layout), or a comparison (table or compare layout).

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `(string \| { text: string, icon?: string, iconWeight?: "thin" \| "light" \| "regular" \| "bold" \| "fill" \| "duotone", iconTone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface", children?: same shape[] })[]` | required | Strings, or objects with a Phosphor icon and children. Children of children are not drawn. |

```json
{
  "type": "bullets",
  "items": [
    "**Fixed cost** falls 14% once four leases end",
    "Overtime disappears with the morning queue",
    "Mis-sorts drop below 0.5%"
  ]
}
```

```json
{
  "type": "bullets",
  "items": [
    {
      "text": "**Lyon** is ready to scale",
      "icon": "check-circle",
      "children": ["Ten weeks above target", "Crew trained on both lines"]
    },
    { "text": "**Turin** needs a new lease", "icon": "warning", "iconTone": "accent" }
  ]
}
```

### `quote`

A quotation with an optional attribution line.

**Use it for:** The words of a customer, employee or expert are the evidence.  
**Avoid when:** Nobody said it. A claim of your own belongs in the title or a callout.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `string` | required | The quotation, without quotation marks. |
| `attribution` | `string` |  | Name and role of the speaker. |

```json
{
  "type": "quote",
  "text": "I stopped checking the tracking page. The parcel is just there at nine.",
  "attribution": "Pharmacy owner, Grenoble pilot region"
}
```

### `table`

A data table that right-aligns numeric columns on its own.

**Use it for:** Several items compared on several criteria, or figures people will look up.  
**Avoid when:** One series tells the story. A chart shows a trend or a ranking faster.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `(string \| { label: string, align?: "left" \| "center" \| "right", width?: string })[]` | required | Column labels, or objects with an explicit alignment and CSS width. |
| `rows` | `string[][]` | required | One array of strings per row. Write numbers the way they should read. `\n` in a cell starts a new line. `:harvey-0:`, `:harvey-25:`, `:harvey-50:`, `:harvey-75:` and `:harvey-100:` draw a Harvey ball, for scoring options against criteria. |
| `caption` | `string` |  | Shown above the table. |
| `density` | `"compact" \| "normal"` | `"normal"` | compact uses smaller type and tighter rows. |
| `highlight_rows` | `integer[]` |  | Zero-based indexes of rows to tint. The header does not count. Only the row name turns bold, unless it has bold words of its own. |
| `highlight_columns` | `integer[]` |  | Zero-based indexes of columns to emphasise. |
| `total_row` | `boolean` | `false` | Style the last row as a total. |
| `zebra` | `boolean` | `false` | Light banding on every second row. |

```json
{
  "type": "table",
  "columns": [{ "label": "Option", "width": "34%" }, "Capex", "Unit cost", "Payback"],
  "rows": [
    ["Upgrade all seven hubs", "$44M", "-4%", "9.1 years"],
    ["Consolidate to three", "$19M", "-14%", "2.6 years"],
    ["Outsource sorting", "$3M", "-6%", "1.2 years"]
  ],
  "highlight_rows": [1]
}
```

```json
{
  "type": "table",
  "columns": [{ "label": "Option", "width": "34%" }, "Saving", "Low investment", "Service"],
  "rows": [
    ["Upgrade all seven hubs", ":harvey-25:", ":harvey-0:", ":harvey-75:"],
    ["Consolidate to three", ":harvey-100:", ":harvey-50:", ":harvey-75:"],
    ["Outsource sorting", ":harvey-50:", ":harvey-100:", ":harvey-25:"]
  ],
  "highlight_rows": [1]
}
```

### `chart`

A chart drawn as inline SVG in the theme colors, identical in every export.

**Use it for:** The slide title makes a claim about numbers: a ranking, a trend, a mix, a bridge.  
**Avoid when:** There are only one or two numbers. Use big-number, stats or kpi-band.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `kind` | `"bar" \| "column" \| "stacked-bar" \| "stacked-column" \| "line" \| "area" \| "donut" \| "waterfall" \| "scatter"` | required | Pick it from the verb in the slide title. |
| `title` | `string` |  | Small heading above the plot. Leave it out when the slide title already says it. |
| `categories` | `string[]` |  | One label per value. Required for every kind except scatter. |
| `series` | `({ name?: string, values: (number \| null \| "total")[], tone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface" })[]` |  | One value per category, null for missing data. Required for every kind except scatter. In a waterfall, "total" prints the running total: use it mid-series for a subtotal and at the end for the result. |
| `points` | `{ x: number, y: number, label?: string, size?: number }[]` |  | Scatter only, and required there. size turns points into bubbles. |
| `totals` | `integer[]` |  | Waterfall only: indexes of columns that are absolute totals instead of changes. |
| `favorable` | `"increase" \| "decrease"` |  | Waterfall only: which direction is good news. Steps the other way turn red. Without it rises are dark and falls light in one neutral color. Set "decrease" on a bridge of costs. |
| `tones` | `{ [name]: "primary" \| "secondary" \| "accent" \| "muted" \| "surface" }` |  | Waterfall only: the color of single bars by category, such as { "Leases": "accent" }. Beats favorable and highlight. |
| `unit` | `string \| { prefix?: string, suffix?: string, decimals?: integer }` |  | "$M" gives $12M, "%" gives 12%, "users" gives 12 users. The object form is used verbatim. |
| `value_labels` | `boolean` | `true` | Print values on the marks. |
| `legend` | `"auto" \| "none" \| "top" \| "right"` | `"auto"` | auto names series next to their marks where possible. |
| `highlight` | `{ category?: string[] \| string, series?: string[] \| string }` |  | The one thing the title is about. Everything else turns grey. For scatter, category is a point label. |
| `annotations` | `{ category: string, text: string }[]` |  | Short notes attached to a category by a short line, in the color of the mark they are about. On a line chart with a highlighted series the note marks the point of that series. Not available on donut. |
| `y_axis` | `{ min?: number \| null, max?: number \| null, show?: boolean, gridlines?: boolean, label?: string, unit?: string \| { prefix?: string, suffix?: string, decimals?: integer } }` |  | The value axis (horizontal on bar charts). Bars and areas must start at zero. label prints its name above the plot. |
| `reference_lines` | `({ value: number, label?: string, tone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface" })[]` |  | Up to three dashed lines across the plot, such as a target, a budget or break-even. The value is printed after the label, unless the label already contains it ("Break-even: 90"). Neutral by default, tone gives it a brand color. Not on donut, waterfall or scatter. |
| `forecast_from` | `string` |  | The first category that is a forecast. Marks from there on are light with an outline (dashed on lines), behind a divider, and "2027" is printed as "2027F". Bars, columns, lines and areas only. |
| `growth` | `{ from: string, to: string, label?: string, series?: string }[]` |  | Brackets for the change between two categories, up to three. Without a label they print the percent change, or the CAGR when both categories are years at least two apart. series picks one of several, stacks use their total. column, stacked-column, line and area only. |
| `x_axis` | `{ min?: number \| null, max?: number \| null, show?: boolean, gridlines?: boolean, label?: string, unit?: string \| { prefix?: string, suffix?: string, decimals?: integer } }` |  | On scatter charts the horizontal axis. On the other kinds label names the categories, such as "Number of sites", and "show": false hides the names under columns, waterfalls, lines and areas. That happens by itself when label_width is set and the next block is a table with the same names as column labels; "show": true brings them back. |
| `sort` | `"none" \| "asc" \| "desc"` | `"none"` | Order by value or stack total. Bars, columns and donuts only. |
| `aspect` | `"16:9" \| "4:3" \| "1:1" \| "21:9"` |  | The tallest shape the chart may take. Leave it out and the chart uses the space it gets. The chart always spans its column, so with little height it is flatter than asked. |
| `label_width` | `string` |  | Column and stacked-column only: room kept free to the left of the plot, for a table with the same categories below. Set it to the width of the first column of that table, such as "30%". |
| `source` | `string` |  | Where the numbers come from, printed below the plot. Use it when two charts on one slide have different sources. Otherwise set `source` on the slide. |

```json
{
  "type": "chart",
  "kind": "bar",
  "categories": ["Onboarding", "Integrations", "Price", "Support"],
  "series": [{ "name": "Share of churned accounts", "values": [38, 21, 17, 12] }],
  "unit": "%",
  "sort": "desc",
  "highlight": { "category": "Onboarding" },
  "source": "Exit survey, 412 accounts, 2025"
}
```

```json
{
  "type": "chart",
  "kind": "waterfall",
  "categories": ["Cost 2025", "Leases", "Labour", "Line-haul", "Cost 2028"],
  "series": [{ "name": "Cost per parcel", "values": [5.57, -0.48, -0.36, 0.06, "total"] }],
  "totals": [0],
  "unit": { "prefix": "$", "decimals": 2 },
  "favorable": "decrease",
  "source": "Network model, base case"
}
```

```json
{
  "type": "chart",
  "kind": "column",
  "categories": ["2023", "2024", "2025", "2026", "2027"],
  "series": [{ "name": "Revenue", "values": [58, 79, 121, 148, 170] }],
  "unit": "$M",
  "forecast_from": "2026",
  "growth": [{ "from": "2023", "to": "2025" }],
  "reference_lines": [{ "value": 100, "label": "Break-even" }],
  "source": "Management accounts, 2026 and 2027 from the approved plan"
}
```

### `matrix`

A square of four quadrants between two named axes, with a labelled dot for every item.

**Use it for:** Sorting options by judgement on two criteria, such as value against ease, to say which come first.  
**Avoid when:** The positions are measured values (use a scatter chart), or there are more than two criteria (use a table with Harvey balls).

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `x_axis` | `{ label: string, low?: string, high?: string }` | required | The horizontal axis: its name, and the names of its left (low) and right (high) end. The ends default to "Low" and "High". |
| `y_axis` | `{ label: string, low?: string, high?: string }` | required | The vertical axis. low is at the bottom, high at the top. |
| `items` | `{ label: string, x: number, y: number, highlight?: boolean }[]` | required | x and y run from 0 (low) to 1 (high), 0.5 is the line between quadrants. highlight marks the one or two items the title is about and turns the others grey. Up to about eight fit. |
| `quadrants` | `{ top_left?: string, top_right?: string, bottom_left?: string, bottom_right?: string }` |  | A name of one to three words in the outer corner of each quadrant. |

```json
{
  "type": "matrix",
  "x_axis": { "label": "Ease of delivery", "low": "Hard", "high": "Easy" },
  "y_axis": { "label": "Saving a year" },
  "quadrants": {
    "top_left": "Big bets",
    "top_right": "Do first",
    "bottom_left": "Drop",
    "bottom_right": "Quick wins"
  },
  "items": [
    { "label": "Close four sites", "x": 0.3, "y": 0.88, "highlight": true },
    { "label": "Automate sorting", "x": 0.36, "y": 0.32 },
    { "label": "Renegotiate carriers", "x": 0.8, "y": 0.2 }
  ]
}
```

### `gantt`

A plan with a row per activity, grouped into workstreams, and bars and diamonds on a time scale.

**Use it for:** Activities overlap or wait for each other, and the audience has to see when each one runs.  
**Avoid when:** There are only a few dates (use the timeline layout), or each phase needs its own list of points (use the roadmap layout).

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `string[]` | required | The time scale: 2 to 24 weeks, months or quarters of equal length. Every label once. |
| `workstreams` | `({ label?: string, rows: ({ label: string, start?: string \| number, end?: string \| number, tone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface", milestones?: ({ at: string \| number, label: string })[] })[] })[]` | required | Groups of rows. A row has a bar from start to end, milestones (diamonds with a label), or both. Positions are column labels or numbers: "Q2" starts a bar at the beginning of that column, ends it at the end, and puts a milestone in its middle. 1.5 is the middle of the second column. tone colors a bar: leave it out for grey and give primary to the rows the title is about. |
| `today` | `{ at: string \| number, label?: string }` |  | A vertical line at this position. The label defaults to "Today". |
| `legend` | `({ tone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface", label: string })[]` |  | What the bar colors mean, below the plan. Needed as soon as there are two. An entry without a tone explains the grey bars: { "label": "Preparation" }. |

```json
{
  "type": "gantt",
  "columns": ["Q1", "Q2", "Q3", "Q4"],
  "workstreams": [
    {
      "label": "Automation",
      "rows": [
        {
          "label": "Install the Lyon line",
          "start": "Q1",
          "end": "Q2",
          "milestones": [{ "at": 2, "label": "Load test" }]
        }
      ]
    },
    {
      "label": "Closures",
      "rows": [
        { "label": "Dijon and Novara", "start": 2, "end": 2.7, "tone": "primary" },
        { "label": "Ulm and Grenoble", "start": "Q4", "end": "Q4", "tone": "primary" }
      ]
    }
  ],
  "today": { "at": 0.5 }
}
```

### `driver-tree`

A metric broken down from left to right into what drives it, as connected boxes with values.

**Use it for:** Showing which driver explains a result, or where a target has to come from.  
**Avoid when:** There is only one level of parts. A waterfall or a stacked bar shows the sizes as well.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `root` | `{ label: string, value?: string, delta?: string, tone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface", operator?: "+" \| "-" \| "*" \| "/", children?: ({ label: string, value?: string, delta?: string, tone?: "primary" \| "secondary" \| "accent" \| "muted" \| "surface", operator?: "+" \| "-" \| "*" \| "/", children?: same shape[] })[] }` | required | The metric on the left. Every node has a label, and optionally a value, a delta (the change, or the gap to a target), a tone and children. operator says how the children combine: "+", "-", "*" or "/". Two to four levels and up to six end nodes fit. Give a tone only to the path the title is about. |

```json
{
  "type": "driver-tree",
  "root": {
    "label": "Cost per parcel",
    "value": "$5.57",
    "operator": "+",
    "children": [
      {
        "label": "Sites",
        "value": "$1.42",
        "tone": "primary",
        "operator": "/",
        "children": [
          { "label": "Site cost a year", "value": "$57M" },
          { "label": "Parcels a year", "value": "40.0M" }
        ]
      },
      { "label": "Everything else", "value": "$4.15" }
    ]
  }
}
```

### `image`

A picture with an optional caption.

**Use it for:** A photo, screenshot or map that is itself the evidence.  
**Avoid when:** It only decorates. Stock photos next to bullets add nothing.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `src` | `string` | required | A file in assets/ ("assets/plant.jpg") or an http(s) URL. |
| `alt` | `string` |  | Description for screen readers. Always set it. |
| `caption` | `string` |  | Shown below the picture. Takes inline formatting. |

```json
{
  "type": "image",
  "src": "https://placehold.co/1200x800/1f3a5f/f4f6f8?text=Lyon+hub",
  "alt": "Sorting line at the Lyon hub during the morning shift",
  "caption": "Lyon hub, week ten of the pilot"
}
```

### `code`

Monospaced source code on its own surface, without syntax highlighting.

**Use it for:** A technical audience needs to read the exact snippet.  
**Avoid when:** It is longer than about 15 lines. Show the part that matters.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `string` | required | The code, with \n for line breaks. No inline formatting. |
| `language` | `string` |  | Language tag, for custom highlighters. |

```json
{
  "type": "code",
  "language": "ts",
  "source": "const parcel = await scan(belt)\nawait route(parcel, { hub: 'lyon' })"
}
```

### `embed`

A live iframe that is replaced by a static fallback in PDF and PNG exports.

**Use it for:** A video or prototype is shown live, from the browser.  
**Avoid when:** The deck is sent as a PDF. Use an image with a link instead.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `src` | `string` | required | The embed URL, not the share URL ("youtube.com/embed/..."). |
| `title` | `string` | `"Embedded content"` | Accessible name and fallback heading. |
| `aspect` | `"16:9" \| "4:3" \| "1:1" \| "21:9" \| "auto"` | `"16:9"` | Shape of the frame. |
| `fallback_src` | `string` |  | Image shown in exports. |
| `fallback_text` | `string` |  | Text shown in exports when there is no fallback image. Default: the src. |
| `allow` | `string` |  | iframe allow attribute. The default covers autoplay, clipboard and fullscreen. |

```json
{
  "type": "embed",
  "src": "https://www.youtube.com/embed/aqz-KE-bpKQ",
  "title": "Two minute tour of the sorting line",
  "fallback_text": "Watch the tour in the online version of this deck."
}
```

### `card`

A padded box with an optional header and icon that groups other blocks.

**Use it for:** One discrete, named unit in a grid layout: a metric, an option, a segment.  
**Avoid when:** It would wrap ordinary text. Boxes around everything flatten the hierarchy.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `content` | `ContentBlock[]` | required | The blocks inside. Any type, nesting included. |
| `tone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` | `"surface"` | Color role, resolved by the theme. |
| `variant` | `"soft" \| "solid" \| "outline"` | `"soft"` | soft tints the background, solid fills it, outline only draws a border. |
| `padding` | `"none" \| "sm" \| "md" \| "lg"` | `"md"` | Inner spacing. |
| `header` | `string` |  | Label above the content. Replaces a heading block inside the card. |
| `icon` | `string` |  | Phosphor icon next to the header. |
| `iconWeight` | `"thin" \| "light" \| "regular" \| "bold" \| "fill" \| "duotone"` | `"regular"` | Drawing style of the icon. |
| `iconTone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` |  | Color role of the icon. Default: the card tone. |

```json
{
  "type": "card",
  "header": "Cost per parcel",
  "content": [
    { "type": "heading", "level": 1, "text": "$4.71" },
    { "type": "text", "text": "down from $5.57" }
  ]
}
```

### `panel`

A large tinted area that can bleed to the slide edge.

**Use it for:** Setting one side or band of a slide apart from the rest.  
**Avoid when:** The content is a small unit. Use a card.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `content` | `ContentBlock[]` | required | The blocks inside. Any type, nesting included. |
| `tone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` | `"primary"` | Color role, resolved by the theme. |
| `variant` | `"soft" \| "solid" \| "outline"` | `"soft"` | Same options as on cards. |
| `bleed` | `"left" \| "right" \| "top" \| "bottom" \| "all" \| "none"` | `"none"` | Sides that extend past the slide padding. |

```json
{
  "type": "panel",
  "tone": "primary",
  "content": [
    { "type": "heading", "level": 3, "text": "Decision requested today" },
    { "type": "text", "text": "Release $19M for three automated hubs." }
  ]
}
```

### `callout`

A single highlighted statement with a colored edge.

**Use it for:** The one caveat, condition or implication the audience must not miss.  
**Avoid when:** There is already one on the slide. Two callouts cancel each other out.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `string` | required | One sentence. Takes inline formatting. |
| `tone` | `"info" \| "warn" \| "success" \| "danger"` | `"info"` | info for context, warn for risks, success for wins, danger for blockers. |

```json
{
  "type": "callout",
  "tone": "warn",
  "text": "The saving depends on closing two sites **before** the 2027 peak."
}
```

### `badge`

A small rounded label.

**Use it for:** Labelling a category that repeats across cards, such as a region or a phase.  
**Avoid when:** It announces a status or decorates a title. It reads as clutter.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `string` | required | One or two words. |
| `tone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` | `"accent"` | Color role, resolved by the theme. |
| `variant` | `"soft" \| "solid" \| "outline"` | `"soft"` | Same options as on cards. |

```json
{ "type": "badge", "tone": "muted", "text": "Phase 1" }
```

### `icon`

One Phosphor icon in a theme color.

**Use it for:** A single large glyph that anchors a cell in icon-grid or quad.  
**Avoid when:** It sits next to body text, or every item gets one without adding meaning.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `string` | required | Phosphor name in kebab-case, for example "truck" or "chart-line-up". |
| `weight` | `"thin" \| "light" \| "regular" \| "bold" \| "fill" \| "duotone"` | `"regular"` | Drawing style. |
| `size` | `integer` | `32` | Pixels at 1920x1080. |
| `tone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` | `"primary"` | Color role, resolved by the theme. |
| `label` | `string` |  | Accessible name. Leave it out for decorative icons. |

```json
{ "type": "icon", "name": "truck", "weight": "duotone", "size": 64 }
```

### `accent-bar`

A short colored bar.

**Use it for:** Marking the start of the key column or statement, once per slide.  
**Avoid when:** The layout already draws a rule or band.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` | `"accent"` | Color role, resolved by the theme. |
| `size` | `"thin" \| "thick"` | `"thick"` | Thickness. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Direction. |

```json
{ "type": "accent-bar", "tone": "accent" }
```

### `divider`

A thin horizontal rule.

**Use it for:** Separating two groups of blocks that share a column.  
**Avoid when:** White space or a heading already separates them.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | `"primary" \| "secondary" \| "accent" \| "muted" \| "surface"` | `"muted"` | Color role, resolved by the theme. |

```json
{ "type": "divider" }
```

### `svg`

A hand-written SVG drawing, sanitized when the slide renders.

**Use it for:** A diagram that no chart, table or layout can express, such as a system map.  
**Avoid when:** A chart block or a layout such as process does the job.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `string` | required | One complete <svg> element with a viewBox. Color it with var(--color-primary) and currentColor. |
| `alt` | `string` |  | Description for screen readers. Always set it. |
| `width` | `string` |  | CSS length, for example "70%". Default: the full width available. |
| `height` | `string` |  | CSS length, for example "420px". |

```json
{
  "type": "svg",
  "alt": "Parcels flow from pickup through one hub to delivery",
  "width": "80%",
  "source": "<svg viewBox=\"0 0 600 120\"><g fill=\"none\" stroke=\"var(--color-primary)\" stroke-width=\"3\"><rect x=\"5\" y=\"30\" width=\"150\" height=\"60\"/><rect x=\"225\" y=\"30\" width=\"150\" height=\"60\"/><rect x=\"445\" y=\"30\" width=\"150\" height=\"60\"/></g><path d=\"M155 60H225M375 60H445\" stroke=\"var(--color-secondary)\" stroke-width=\"3\"/><g fill=\"currentColor\" font-size=\"24\" text-anchor=\"middle\"><text x=\"80\" y=\"68\">Pickup</text><text x=\"300\" y=\"68\">Hub</text><text x=\"520\" y=\"68\">Delivery</text></g></svg>"
}
```

### `html`

Hand-written HTML with scoped CSS, sanitized when the slide renders.

**Use it for:** A one-off arrangement of text that no layout or block offers.  
**Avoid when:** Anything else works. Custom markup does not follow later layout changes.

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `string` | required | The markup. Scripts, forms, iframes and event handlers are removed. |
| `css` | `string` |  | Styles for this block only. Use the theme variables for colors, var(--fs-body) and px for sizes, never rem or vw. |

```json
{
  "type": "html",
  "source": "<div class=\"path\"><b>7 hubs</b><span>becomes</span><b class=\"to\">3 hubs</b></div>",
  "css": ".path { display: flex; gap: var(--space-4); align-items: baseline; font-size: var(--fs-body); } .path b { font-size: var(--fs-headline); } .path .to { color: var(--color-primary-text); }"
}
```

<!-- generated:blocks:end -->

## Notes on tables

Alignment is automatic: a column that holds mostly numbers is right-aligned, header included, and digits line up. The first column names the rows and stays left. Set `align` to override either. Short rows are padded.

`\n` in a cell starts a new line: `"50%\n6%\n30"`. All lines take the alignment of the column, and a cell with a number on every line counts as numeric.

The text of the first column starts on the left edge of the title, the last column ends on the right margin. The tint of `highlight_rows` and `zebra` reaches a little past both edges, so tables with and without it line up.

Under a two-line title a slide fits 8 single-line rows at normal density and 11 at compact, or 5 rows of two lines. A callout below takes the place of two rows, or of one row of two lines. A one-line title usually makes room for one row more. Past that the slide shrinks, so split the table or cut rows.

## Notes on images, code and embeds

- The editor stores uploads in `assets/` and writes the path into `src`. Its lint warns when `alt` is missing.
- `code` fills `data-language` on the `<pre>`. There is no built-in highlighter; register a custom component if you need one.
- `embed` is described in [embed.md](./features/embed.md).

## Charts

Charts are drawn as inline SVG at render time. There is no client JavaScript and no dependency, so a chart looks the same in the viewer, PDF, HTML and PNG exports. All colors come from the theme, including any `style_overrides`. The fields are listed under [`chart`](#chart).

### Which chart for which message

Write the slide title first, as a full sentence that states the conclusion. The verb usually picks the chart.

| The title says | Use | Notes |
|----------------|-----|-------|
| A is bigger than B | `bar` | Best with long labels. Add `"sort": "desc"` unless the order means something. |
| It grew, it fell (few periods) | `column` | Up to about 12 periods, then switch to `line`. |
| It grew, it fell (many periods, or several series) | `line` | Keep to 5 series and highlight the one the title is about. |
| Volume built up over time | `area` | Several series are stacked. |
| The mix changed | `stacked-column` | Put the most important series first, it sits on the baseline. |
| The mix differs between groups | `stacked-bar` | Use percentages that add up to 100. |
| One part dominates the whole | `donut` | Up to 6 slices, the rest folds into "Other". |
| This is how we got from X to Y | `waterfall` | Totals are checked against the steps. |
| These two things move together | `scatter` | Name both axes. |

Four habits make the difference:

- **One message, one highlight.** `highlight` paints the subject in the primary color and turns everything else grey.
- **Leave out the chart title** when the slide title already says it. Use `title` when two charts share a slide.
- **Keep direct labels on.** The value axis disappears when every mark is labelled, because it would say the same thing twice.
- **Always give a `source`.**

### Forecasts, growth and targets

| Field | What it draws |
|-------|---------------|
| `forecast_from` | The first category that is a forecast. Everything from there on is light with an outline, dashed on line charts, behind a divider. "2027" is printed as "2027F". |
| `growth` | Brackets above the plot, `[{ "from": "2022", "to": "2025" }]`. Without a `label` they print the percent change, or the CAGR when both ends are years at least two apart. On a chart with several series the bracket follows the highlighted one, or the one named in `series`. Stacks use their total. |
| `reference_lines` | Dashed lines for a target, a budget or break-even. The value is added to the label unless the label already contains it: `"Break-even"` prints "Break-even $90M", `"Break-even: 90"` stays as it is. Neutral by default, `tone` gives a line a theme color. Value labels move out of its way. |
| `highlight` with `forecast_from` | A highlighted forecast keeps most of its color, so it still reads as the subject. |
| `x_axis.label` | The name of the category axis, under the columns or above the names of the bars. `y_axis.label` names the values. |

### Waterfall colors

In a waterfall, `"total"` in the middle of the values draws a subtotal and at the end the result. Totals carry the brand color. Steps are neutral: a rise is drawn in the second brand color and a fall in a light tint of it, because fewer lost jobs or lower costs are not bad news.

| To say | Write |
|--------|-------|
| Which direction is good | `"favorable": "increase"` (profit) or `"favorable": "decrease"` (cost). Steps the other way turn red, or grey in a theme whose brand color is red itself. |
| Which bar the title is about | `"highlight": { "category": "Leases" }`. It turns primary and the rest grey. With only totals in the highlight the steps keep their colors. |
| The color of one bar | `"tones": { "Leases": "accent" }`. Beats the other two. |

### A column chart above a table

To stand each column over its own figures, give the table equal, centered columns and keep the width of its first column free in the chart with `label_width`:

```json
[
  {
    "type": "chart",
    "kind": "column",
    "categories": ["2027", "2028", "2029", "2030"],
    "series": [{ "name": "Position", "values": [-41, -80, -75, 60] }],
    "label_width": "28%"
  },
  {
    "type": "table",
    "density": "compact",
    "columns": [
      { "label": "$M", "width": "28%" },
      { "label": "2027", "width": "18%", "align": "center" },
      { "label": "2028", "width": "18%", "align": "center" },
      { "label": "2029", "width": "18%", "align": "center" },
      { "label": "2030", "width": "18%", "align": "center" }
    ],
    "rows": [["Cost", "-44", "-62", "-44", "0"], ["Profit", "3", "23", "49", "67"]]
  }
]
```

When the column labels of the table repeat the categories, as here, the chart leaves its own row of names out and gives the height to the columns. `"x_axis": { "show": true }` prints them anyway, and `"show": false` hides them under any column, waterfall, line or area chart.

The chart takes the height the table leaves, and always spans the columns below it. Under 240px `verso snapshot` warns that it is too flat.

### Charts next to each other

Two bar charts on a slide that list the same categories in the same order get the same rows, also when only one has a legend or a reference line. The reader can then look across. Two column charts share their baseline.

Leave the value labels on: a value axis would take its own room on the left. The legend of a stacked chart has to be at the `"top"` for the same reason.

Mistakes fail validation with a readable message: a series with the wrong number of values, a highlight that does not exist, a bar chart that does not start at zero, a waterfall that does not add up.

### Examples

Comparison with long labels:

```json
{
  "type": "chart",
  "kind": "bar",
  "categories": ["Slow or confusing onboarding", "Missing integrations", "Price increase at renewal"],
  "series": [{ "name": "Share of churned accounts", "values": [38, 21, 17] }],
  "unit": "%",
  "highlight": { "category": "Slow or confusing onboarding" }
}
```

Trend with one series in focus:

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

Volume over time:

```json
{
  "type": "chart",
  "kind": "area",
  "categories": ["Q1", "Q2", "Q3", "Q4"],
  "series": [{ "name": "Orders per day", "values": [8200, 9100, 14100, 18600] }]
}
```

Composition over time:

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

Composition by group:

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

Share of a whole:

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

Actuals, forecast, growth and a target in one chart:

```json
{
  "type": "chart",
  "kind": "column",
  "categories": ["2023", "2024", "2025", "2026", "2027"],
  "series": [{ "name": "Revenue", "values": [58, 79, 121, 148, 170] }],
  "unit": "$M",
  "forecast_from": "2026",
  "growth": [{ "from": "2023", "to": "2025" }, { "from": "2025", "to": "2027" }],
  "reference_lines": [{ "value": 100, "label": "Break-even" }],
  "x_axis": { "label": "Financial year" }
}
```

Bridge. Values are changes, `totals` marks the opening column, and `"total"` shows the running total:

```json
{
  "type": "chart",
  "kind": "waterfall",
  "categories": ["EBITDA 2024", "Volume", "Pricing", "Input costs", "EBITDA 2025"],
  "series": [{ "name": "EBITDA", "values": [64, 18, 14, -21, "total"] }],
  "totals": [0],
  "unit": "$M"
}
```

Relationship:

```json
{
  "type": "chart",
  "kind": "scatter",
  "points": [
    { "x": 21, "y": 24, "size": 110, "label": "India" },
    { "x": 4, "y": 11, "size": 120, "label": "Germany" }
  ],
  "x_axis": { "label": "Revenue growth", "unit": "%" },
  "y_axis": { "label": "Operating margin", "unit": "%" },
  "highlight": { "category": "India" }
}
```

The `examples/charts` deck shows every kind on a full slide.

## Custom markup

`svg` and `html` are for visuals no built-in block covers. Reach for `table`, `chart`, `card` and the layouts first: they follow theme and layout changes on their own, custom markup only does what you write.

**Use the theme CSS variables for every color.** Hard-coded colors break as soon as the deck switches theme or a slide overrides a color.

| Variable | Use |
|----------|-----|
| `var(--color-primary)` | Main brand color, headings, key marks. |
| `var(--color-secondary)` | Supporting color, connectors. |
| `var(--color-accent)` | The one thing to look at. |
| `var(--color-surface)` / `var(--color-muted)` | Quiet fills and lines. |
| `currentColor` | Text and neutral lines. Prefer it to `var(--color-foreground)`, which light themes leave undefined. |

Tints: `color-mix(in srgb, var(--color-primary) 12%, transparent)`.

The `css` of an `html` block applies to this block only. Every selector is prefixed with a class unique to the block, so short names such as `.kpi` are safe. `:root`, `html` and `body` refer to the block itself. `@media`, `@container` and `@keyframes` work, other at-rules and nested rules are dropped, and so are `{{variables}}`.

### What the sanitizer removes

`svg` and `html` sources go through an allowlist when the slide renders:

- Scripts, iframes, objects, embeds, `<link>`, `<meta>`, `<base>`, forms and form controls, media players, and SVG animation elements.
- Every `on*` handler, `data-*` attributes, and anything else not on the list.
- URLs that are not `http(s)`, `mailto:` (links only), relative, or `data:image` (images only). `<use>` and gradients can only point inside the same document.
- `@import`, script URLs, `position: fixed`, functions that are not on the list (`expression()`, `image-set()`), and any CSS value with unbalanced quotes or brackets.
- Classes that start with `verso-` or `layout-`, which belong to the page.

A `<style>` element inside the source is kept and scoped the same way as `css`. Ids are prefixed per block, so two drawings can both use `id="arrow"`. Unknown tags are removed but their text stays. Nesting that HTML does not allow, such as a `<div>` directly in a `<table>`, is corrected or dropped.

The filter stops code from running and keeps a block inside its slide. It does not judge the content: markup can still load remote images, link anywhere, or cover the rest of its own slide. Review blocks from people you do not trust. [Security](./security.md) has the threat model and the limits.

## Custom blocks

Register a component in `verso.config.ts`:

```ts
import { defineComponent, html } from '@starside-io/verso-runtime'

export default {
  components: [
    defineComponent({
      name: 'metric',
      render: (props: { label: string; value: string }) =>
        html`<div class="metric"><span class="value">${props.value}</span><span class="label">${props.label}</span></div>`,
    }),
  ],
}
```

In a slide:

```json
{ "type": "metric", "label": "Customers", "value": "12,431" }
```

The schema's `custom` type is a passthrough, so any unknown `type` is forwarded to your component as-is. If no component is registered for that type, the runtime renders an empty placeholder div.

## Variable interpolation

Any text field can reference deck-level variables as `{{key}}`:

```json
{ "type": "text", "text": "Prepared by {{author}} on {{date}}." }
```

See [variables.md](./features/variables.md) for the full list of built-in keys and how to declare custom ones.
