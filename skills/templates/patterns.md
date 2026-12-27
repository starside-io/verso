# Patterns

Worked slides for the two registers, board deck and keynote. Copy the structure and replace the content.

## Board deck

These slides belong to one deck and share one set of base figures, so they can be checked against each other. The rules behind them are in [logic.md](logic.md).

### Executive summary

The slide right after the cover, answer first. Someone who reads only this one can decide. `executive-summary` holds an argument: the title is the claim, `statement` adds the how and the how much, each finding is a bold lead with one supporting line, and `ask` says what you want from the room. The leads, read alone, are the storyline of the deck.

The ask panel is as tall as the findings, so a single short sentence leaves half of it empty. Fill it with what the room needs to decide: what is released today, the total commitment, and the conditions, in two short texts of one or two sentences.

```json
{
  "id": "summary",
  "header": "Recommendation",
  "title": "Guided setup would halve our churn by 2028",
  "layout": "executive-summary",
  "slots": {
    "statement": [
      { "type": "text", "text": "Investing **$1.9M** in the first 60 days of every account protects **$4.3M** of revenue a year from 2028, against losing 18% of customers every year as today." }
    ],
    "findings": [
      {
        "type": "card",
        "header": "Slow onboarding is the main reason customers leave",
        "content": [{ "type": "text", "text": "It explains 38% of churned accounts, more than price and support combined." }]
      },
      {
        "type": "card",
        "header": "The specialists earn their cost",
        "content": [{ "type": "text", "text": "Setup without them is $0.8M cheaper, but leaves $0.8M less cash by 2029." }]
      },
      {
        "type": "card",
        "header": "The case has room for error",
        "content": [{ "type": "text", "text": "The full $1.9M is back by the end of 2029 if churn falls below 13.6%. The plan is 9%." }]
      }
    ],
    "ask": [
      {
        "type": "card",
        "tone": "accent",
        "header": "What we ask for today",
        "content": [
          { "type": "text", "text": "Release **$0.4M** for a pilot with 60 accounts." },
          { "type": "text", "text": "Approve **$1.9M** in total. The other $1.5M needs two passed gates and the data protection sign-off." }
        ]
      }
    ]
  },
  "source": "Exit survey and internal cost model (illustrative)"
}
```

When three figures carry the decision, use `kpi-band` instead: ask, return and what has to be true as cards, the reasons below.

```json
{
  "id": "summary",
  "header": "Recommendation",
  "title": "Approve $1.9M for guided setup, which halves churn by 2028",
  "layout": "kpi-band",
  "slots": {
    "kpis": [
      {
        "type": "card",
        "header": "Investment",
        "content": [
          { "type": "heading", "level": 1, "text": "$1.9M" },
          { "type": "text", "text": "cash, in three tranches" }
        ]
      },
      {
        "type": "card",
        "header": "Revenue protected",
        "content": [
          { "type": "heading", "level": 1, "text": "$4.3M" },
          { "type": "text", "text": "a year from 2028, against churn of 18%" }
        ]
      },
      {
        "type": "card",
        "header": "At risk before the gate",
        "content": [
          { "type": "heading", "level": 1, "text": "$0.4M" },
          { "type": "text", "text": "the rest needs a passed pilot" }
        ]
      }
    ],
    "body": [
      { "type": "heading", "level": 2, "text": "Why we recommend it" },
      {
        "type": "bullets",
        "items": [
          "Slow onboarding is the largest single reason customers leave",
          "Setup without specialists is cheaper, but keeps fewer customers",
          "The money is back by the end of 2029 if churn falls below **13.6%**"
        ]
      }
    ]
  },
  "source": "Internal cost model (illustrative)"
}
```

### Options scored against criteria

Print figures where you have them and use Harvey balls for what is judged: `:harvey-0:`, `:harvey-25:`, `:harvey-50:`, `:harvey-75:` and `:harvey-100:`. Word every judged criterion so that fuller is better ("Ease of delivery", not "Difficulty"), highlight the chosen row, explain the scale in a line below, and say in `source` who scored.

The rows are doing nothing (costed), the proposal without its most expensive part, the proposal, and a real alternative. The title compares the proposal with the strongest of the others.

```json
{
  "id": "options",
  "header": "Options",
  "title": "The specialists cost $0.8M more and leave $0.8M more by 2029",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "table",
        "columns": [
          { "label": "Option", "width": "30%" },
          "One-off cost",
          "Revenue lost a year",
          "Net cash by 2029",
          "Ease of delivery",
          "Easy to reverse"
        ],
        "rows": [
          ["Do nothing", "$0", "$8.6M", "Baseline", ":harvey-100:", ":harvey-100:"],
          ["Guided setup, self-service", "$1.1M", "$6.2M", "+$3.3M", ":harvey-75:", ":harvey-75:"],
          ["**Guided setup with specialists**", "$1.9M", "$4.3M", "+$4.1M", ":harvey-50:", ":harvey-50:"],
          ["Cut prices by 10%", "$0", "$7.7M", "-$12.6M", ":harvey-100:", ":harvey-0:"]
        ],
        "highlight_rows": [2]
      },
      {
        "type": "text",
        "text": "Net cash is against doing nothing, undiscounted. Score: :harvey-0: not met, :harvey-50: in part, :harvey-100: in full"
      }
    ]
  },
  "source": "Internal cost model; scores by the project team (illustrative)"
}
```

### Priorities on two criteria

A `matrix` block goes into the wide column of `one-third-right`, with the "so what" beside it. Place items by judgement and name the axes so that the top right is the best place. Highlight one or two items, the ones the title is about. The order it shows has to be the order of the plan, see [logic.md](logic.md#one-story-about-priorities). Measured values belong in a `scatter` chart.

### What drives a result

A `driver-tree` block alone in `content` breaks a metric down from left to right. Check the arithmetic: with an `operator` the children have to combine into the value of their parent. Give `tone` only to the path from the metric to the driver in the title. Three levels read well and hold six end nodes, or four with a `callout` below: [layouts.md](layouts.md#how-much-fits) has the numbers. Give deltas to the marked path only, so that they stand out.

### Plan with overlapping workstreams

A `gantt` block alone in `content`, up to ten rows, or nine with a `legend`. Bars are grey by default: give `primary` to the rows of the title and add a `legend`. A legend entry without a `tone` explains the grey bars: `[{ "tone": "primary", "label": "Decides the end date" }, { "label": "Other work" }]`. Milestones are gates and hand-overs, not every date. Keep their labels to three words.

Positions given as numbers count columns from the left edge: 0 is the start of the first column, 1 is its end and the start of the second, and with N columns N is the end of the last. For a date, count the full columns before it and add the part of its own column that has passed. With monthly columns from April on, 15 July is April, May and June (3) plus 14 of 31 days (0.45): `"at": 3.45`. Writing `"Jul"` instead puts the milestone in the middle of July, starts a bar on 1 July and ends one on 31 July.

For phases with a budget or a list each, use `roadmap`.

### Sensitivity

Show what each assumption costs when it fails, largest first, and beside it what is left: under the plan, after the worst single miss, and with everything missed at once. Test cost overrun and delay as well as a smaller benefit. Compute the combined case in the model. It is not the sum of the bars, because the misses overlap.

Put the runner-up through the same cases. Here it wins in both stressed cases, so the slide says so, and says why the recommendation stands. The title names what was tested, no more.

```json
{
  "id": "sensitivity",
  "header": "The case",
  "title": "The case holds if any one of four tested misses occurs, not all",
  "layout": "one-third-right",
  "slots": {
    "left": [
      {
        "type": "chart",
        "kind": "bar",
        "title": "Net cash lost by the end of 2029",
        "categories": [
          "Churn falls to 12%, not 9%",
          "Rollout six months late",
          "Eight specialists, not five",
          "One-off cost 30% higher"
        ],
        "series": [{ "name": "Net cash lost", "values": [2.7, 1.6, 1, 0.6] }],
        "unit": "$M",
        "highlight": { "category": "Churn falls to 12%, not 9%" }
      }
    ],
    "right": [
      { "type": "heading", "level": 3, "text": "What is left by 2029" },
      {
        "type": "table",
        "columns": ["$M", { "label": "Specialists", "align": "right" }, { "label": "Self-service", "align": "right" }],
        "rows": [["Plan", "4.1", "3.3"], ["Worst miss", "1.4", "1.8"], ["All missed", "-1.2", "0.9"]]
      },
      { "type": "text", "text": "The plan breaks even at churn of **13.6%**." },
      { "type": "text", "text": "Self-service is better if churn stays above **11%**. The pilot costs the same for both and tells us before we hire." }
    ]
  },
  "source": "Internal cost model, undiscounted, against doing nothing (illustrative)",
  "notes": "Worst miss: a third of the effect is lost, so churn is 12% with specialists and 14.7% with self-service."
}
```

### Cash and payback

Cumulative cash, not yearly cash, shows when the money is back. The figures below stand under their columns because `label_width` on the chart equals the `width` of the first column of the table: see [charts.md](charts.md#a-table-under-a-chart). A compact table and a line of text instead of a callout leave the bars the height they need: check in the image that they are tall enough to compare.

The chart names its baseline. Here new customers replace those who leave, so doing nothing keeps today's cash and one payback is enough. Where doing nothing gets worse, add a row with the actual cash of each year, and compare a credit line with that row only ([logic.md](logic.md#payback)).

```json
{
  "id": "cash",
  "header": "The case",
  "title": "The $1.9M is back by June 2028, 26 months after the start",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "chart",
        "kind": "column",
        "title": "Cumulative net cash against doing nothing",
        "categories": ["2026", "2027", "2028", "2029", "2030"],
        "series": [{ "name": "Cumulative net cash", "values": [-1.5, -1.1, 1.5, 4.1, 6.7] }],
        "unit": "$M",
        "highlight": { "category": "2028" },
        "label_width": "25%"
      },
      {
        "type": "table",
        "density": "compact",
        "columns": [
          { "label": "$M", "width": "25%" },
          { "label": "2026", "width": "15%", "align": "center" },
          { "label": "2027", "width": "15%", "align": "center" },
          { "label": "2028", "width": "15%", "align": "center" },
          { "label": "2029", "width": "15%", "align": "center" },
          { "label": "2030", "width": "15%", "align": "center" }
        ],
        "rows": [["Net cash in the year", "-1.5", "+0.4", "+2.6", "+2.6", "+2.6"]]
      },
      {
        "type": "text",
        "text": "New sales replace lost customers, so doing nothing keeps cash at **today's level**. At full effect from the first day, payback would take nine months ($1.9M / $2.6M a year)."
      }
    ]
  },
  "source": "Internal cost model, undiscounted, after running cost (illustrative)"
}
```

### Tranches and gates

Money that is released in steps needs today's value, the plan and the gate side by side, so that the board sees that the gate can fail and how much room it leaves. With several measures per gate, put each on its own line of the cell: `\n` in a cell breaks the line. The lines only stay level while no line wraps on its own, so keep every one short and give the column with the longest text a `width`.

- **When doing nothing gets worse**, add a "No action" column after "Today". Without it a gate that only slows the decline looks like progress.
- **Beware of measures that existing volume can meet.** Visits moved from the old site to the new one pass a gate on visits at the new one. Measure the total, or what is new.
- **Test the gates together.** The line below the table gives the case with every gate at its minimum, and what is lost if the first one fails. See [logic.md](logic.md#gates-that-can-fail).

```json
{
  "id": "gates",
  "header": "Plan and control",
  "title": "Each tranche is released only if the phase before it worked",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "table",
        "columns": [
          { "label": "Decision point", "width": "18%" },
          { "label": "Measure", "width": "33%" },
          { "label": "Today", "align": "right" },
          { "label": "Plan", "align": "right" },
          { "label": "Gate", "align": "right" },
          { "label": "Releases", "width": "20%" }
        ],
        "rows": [
          [
            "**1: Pilot**\n15 Jul 2026",
            "Median days to go live\nLive within 60 days",
            "64\n45%",
            "21\n90%",
            "**25**\n**80%**",
            "$0.9M for all new accounts"
          ],
          [
            "**2: Scale**\n15 Dec 2026",
            "Days, at full volume\nPilot accounts lost by month 6",
            "64\n9%",
            "21\n4%",
            "**25**\n**5%**",
            "$0.6M for stalled accounts"
          ]
        ]
      },
      {
        "type": "callout",
        "tone": "info",
        "text": "With both gates at their minimum, churn ends near 11%: below the break-even of 13.6%, with $2.3M left by 2029. If gate 1 fails we stop, and the $0.4M is lost."
      }
    ]
  },
  "source": "Programme plan and cost model. Pilot accounts have the mix of the whole customer base (illustrative)"
}
```

### Phased plan

A phase with a budget, a gate or several deliverables goes into `roadmap`. A heading before the blocks of each period names it. `timeline` is for dated milestones with one line each.

```json
{
  "id": "phases",
  "header": "Plan and control",
  "title": "Guided setup reaches every account in three phases",
  "layout": "roadmap",
  "slots": {
    "columns": [
      { "type": "heading", "level": 3, "text": "April 2026: Pilot" },
      { "type": "text", "text": "**Gate, 15 July:** go-live in 25 days" },
      {
        "type": "bullets",
        "items": ["60 new accounts", "Run by the current team", "Bank links for 6 of 10 banks", "Budget: $0.4M"]
      },
      { "type": "heading", "level": 3, "text": "September 2026: Scale" },
      { "type": "text", "text": "**Gate, 15 December:** 5% lost at most" },
      {
        "type": "bullets",
        "items": ["All new accounts", "Five specialists, hired after gate 1", "Bank links for all 10 banks", "Budget: $0.9M"]
      },
      { "type": "heading", "level": 3, "text": "February 2027: Extend" },
      { "type": "text", "text": "**Review, 30 June:** churn on plan" },
      { "type": "bullets", "items": ["Stalled accounts", "Same team, no new hires", "Check-in at day 45", "Budget: $0.6M"] }
    ]
  },
  "source": "Programme plan (illustrative)"
}
```

### Risks

One table, most serious first. The value at stake comes from the model, the trigger is something that can be measured that today's figures do not already meet, and that moves with the loss in the same row. For a regulated or labour-heavy programme cover the regulator, labour, delivery and reputation, one row each.

```json
{
  "id": "risks",
  "header": "Plan and control",
  "title": "Slow bank links are the one risk that could sink the case",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "table",
        "columns": ["Risk", "Revenue at stake a year", "Trigger", "Response", "Owner"],
        "rows": [
          ["**Bank links slip**", "$2.4M", "Fewer than 6 of 10 live by June", "Manual import, delay phase two", "Product"],
          ["**Specialists hired late**", "$0.7M", "Fewer than 3 signed by 15 August", "Borrow from support", "People"],
          ["**Old accounts refuse**", "$0.5M", "Under 40% accept by April 2027", "Offer setup at renewal", "Sales"]
        ],
        "highlight_rows": [0]
      }
    ]
  },
  "source": "Programme risk register (illustrative)"
}
```

### Decision

The last slide lists what is being approved, later tranches included, with the total commitment as its last row. Every condition the plan depends on stands here. Work required for safety or by law has no commercial condition. Use `callout-banner` instead when there is a single yes or no.

```json
{
  "id": "decision",
  "header": "Decision",
  "title": "We ask you to approve $1.9M and release $0.4M today",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "table",
        "columns": ["We ask you to approve", "Amount", "Start", "Condition", "Owner"],
        "rows": [
          ["**Pilot with 60 accounts**", "$0.4M", "1 Apr 2026", "Data protection sign-off", "Customer Success"],
          ["Setup for new accounts", "$0.9M", "1 Sep 2026", "Gate 1 passed on 15 July", "Customer Success"],
          ["Setup for stalled accounts", "$0.6M", "1 Feb 2027", "Gate 2 passed on 15 December", "Product"],
          ["Total commitment", "$1.9M", "", "", ""]
        ],
        "highlight_rows": [0],
        "total_row": true
      },
      {
        "type": "callout",
        "tone": "info",
        "text": "Offers to the five specialists go out after gate 1. If the pilot misses it, we lose $0.4M and $1.5M stays unspent."
      }
    ]
  },
  "source": "Programme plan (illustrative)"
}
```

### Chart with its "so what"

A chart alone leaves the reading to the audience. Put it in the wide column of a one-third layout and say beside it what it means and what follows, or keep it full width with a `callout` below. Do not repeat its numbers. For a target or a break-even draw a `reference_lines` entry, see [charts.md](charts.md).

## Keynote

An all-hands, a launch or a conference talk is seen from the back of a room while someone speaks. The speaker carries the argument and the slide carries one thing.

### Rhythm

Work in beats of three or four slides: **statement, number, proof, pause**. A statement says what this part is about, a number makes it concrete, a proof shows it once, a pause (a picture, a quote, a single line) lets it land. Then the next beat starts. Never two dense slides in a row.

- 25 words on a slide, 40 at most. One chart, one highlight, no table with more than three rows.
- Titles of three to ten words, still a claim: "We lose one day a week to our own tools".
- `\n` in a title breaks the line where the speaker pauses.
- No agenda, no executive summary, no section trackers on picture slides. The opening states the message, the ending repeats it as a call to act.
- `notes` hold what the speaker says, and the source of every number that has none on the slide.
- Sources stay on charts. The footer can be page numbers only, or be hidden on picture slides.

### Theme

Small type is lost on a stage. Raise the whole scale with `typography.scale` 1.1 to 1.2 in a project theme: take the colors of a built-in theme from `verso themes --json`, for example `verso-neon` or `verso-mars`, and save them as `themes/keynote.json`:

```json
{
  "name": "keynote",
  "colors": {
    "primary": "#FF7A59",
    "secondary": "#5CC8D7",
    "classic": "#10141F",
    "accent": "#FFD166",
    "surface": "#1B2233",
    "background": "#10141F",
    "foreground": "#F2F5FA"
  },
  "typography": { "heading_weight": 700, "scale": 1.15 }
}
```

A title line then holds about 50 characters instead of 60. Dark themes suit a dark room and a screen. For a bright room or a printed handout stay with a light one.

### Pictures you draw yourself

Never invent an image URL. A keynote still needs pictures, and you can draw one: write an SVG illustration into `assets/` and use it like a photo. It works in the snapshot, PDF, HTML and PNG.

```json
{
  "id": "one-road",
  "title": "Fourteen platforms.\nWe need one.",
  "layout": "picture-fill",
  "slots": {
    "image": [{ "type": "image", "src": "assets/one-road.svg", "alt": "Fourteen tangled lines join into one" }]
  }
}
```

- Theme variables do not reach an image file. Use the hex values of the theme (`verso themes --json`), and change them there when the theme changes.
- `picture-fill`: `viewBox="0 0 1920 1080"`, and keep the subject in the top 55 percent. The title stands on a gradient over the bottom. Let the background run to every edge, because the picture is cropped to fill the slide.
- Side pictures (`image-left`, `image-right`): keep the subject in the middle, the edges are cropped.
- No text inside the drawing: it does not load the deck's fonts and does not scale with the slide.
- Simple beats busy: a few shapes, one accent color, one idea. Repeat a motif from the opening on the last slide.
- For a diagram with labels use an `svg` block instead, which does follow the theme. See [diagrams.md](diagrams.md).
