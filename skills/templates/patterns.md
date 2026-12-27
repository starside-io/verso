# Patterns

Worked slides for the two registers, board deck and keynote. Copy the structure and replace the content.

## Board deck

### Executive summary

The slide right after the cover, answer first. Someone who reads only this one can decide. `executive-summary` holds an argument: the title is the claim, `statement` adds the how and the how much, each finding is a bold lead with one supporting line, and `ask` says what you want from the room. The leads, read alone, are the storyline of the deck.

```json
{
  "id": "summary",
  "header": "Recommendation",
  "title": "Guided setup would halve our churn within two years",
  "layout": "executive-summary",
  "slots": {
    "statement": [
      { "type": "text", "text": "Investing **$1.9M** in the first 60 days of every account protects **$4.3M** of revenue a year from 2027." }
    ],
    "findings": [
      {
        "type": "card",
        "header": "Slow onboarding is the main reason customers leave",
        "content": [{ "type": "text", "text": "It explains 38% of churned accounts, more than price and support combined." }]
      },
      {
        "type": "card",
        "header": "Guided setup beats hiring and price cuts",
        "content": [{ "type": "text", "text": "Both alternatives cost more and keep fewer customers." }]
      },
      {
        "type": "card",
        "header": "The case has room for error",
        "content": [{ "type": "text", "text": "It pays back as long as churn falls below 14%. The plan is 9%." }]
      }
    ],
    "ask": [
      {
        "type": "card",
        "tone": "accent",
        "header": "What we ask for today",
        "content": [{ "type": "text", "text": "Release **$0.4M** for the pilot. The rest needs a passed gate." }]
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
  "title": "Approve $1.9M for guided setup, which halves churn within two years",
  "layout": "kpi-band",
  "slots": {
    "kpis": [
      {
        "type": "card",
        "header": "Investment",
        "content": [
          { "type": "heading", "level": 1, "text": "$1.9M" },
          { "type": "text", "text": "cash, over nine months" }
        ]
      },
      {
        "type": "card",
        "header": "Revenue protected",
        "content": [
          { "type": "heading", "level": 1, "text": "$4.3M" },
          { "type": "text", "text": "a year from 2027, not cash" }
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
          "Hiring and price cuts cost more and keep fewer customers",
          "The plan holds as long as churn falls below **14%**"
        ]
      }
    ]
  },
  "source": "Internal cost model (illustrative)"
}
```

### Options scored against criteria

Harvey balls show a judgement at a glance: `:harvey-0:`, `:harvey-25:`, `:harvey-50:`, `:harvey-75:` and `:harvey-100:`. Word every criterion so that fuller is better ("Low investment", not "Investment"), highlight the chosen row, explain the scale in a line below, and say in `source` who scored. Where you have the figures, print the figures instead.

```json
{
  "id": "options",
  "header": "Options",
  "title": "Guided setup is the only option without a weak spot",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "table",
        "columns": [{ "label": "Option", "width": "34%" }, "Effect on churn", "Low cost", "Speed", "Ease of delivery"],
        "rows": [
          ["**Guided setup**", ":harvey-100:", ":harvey-50:", ":harvey-75:", ":harvey-50:"],
          ["Hire more support staff", ":harvey-50:", ":harvey-0:", ":harvey-50:", ":harvey-75:"],
          ["Cut prices", ":harvey-25:", ":harvey-0:", ":harvey-100:", ":harvey-100:"]
        ],
        "highlight_rows": [0]
      },
      { "type": "text", "text": "Score: :harvey-0: not met, :harvey-50: met in part, :harvey-100: met in full" }
    ]
  },
  "source": "Assessment by the project team (illustrative)"
}
```

### Priorities on two criteria

A `matrix` block goes into the wide column of `one-third-right`, with the "so what" beside it. Place items by judgement and name the axes so that the top right is the best place. Highlight one or two items, the ones the title is about. Measured values belong in a `scatter` chart.

### What drives a result

A `driver-tree` block alone in `content` breaks a metric down from left to right. Check the arithmetic: with an `operator` the children have to combine into the value of their parent. Give `tone` only to the path from the metric to the driver in the title. Three levels read well, four fill the slide. If the deltas need explaining, add one line of text below.

### Plan with overlapping workstreams

A `gantt` block alone in `content`, up to ten rows. Bars are grey by default: give `primary` to the rows of the title and add a `legend`. Milestones are gates and hand-overs, not every date. Keep their labels to three words. For phases with a budget or a list each, use `roadmap`.

### Tranches and gates

Money that is released in steps needs the plan and the gate side by side, so that the board sees how much room there is between them. The gate is never below the break-even on the sensitivity slide.

```json
{
  "id": "gates",
  "header": "Plan and control",
  "title": "Each tranche is released only while the case still pays back",
  "layout": "content",
  "slots": {
    "body": [
      {
        "type": "table",
        "columns": ["Tranche", "Release", "Amount", "Plan by then", "Gate", "If missed"],
        "rows": [
          ["**Pilot**", "April", "$0.4M", "21 days to go live", "30 days", "Stop"],
          ["**All new accounts**", "July", "$0.9M", "Churn at 11%", "13%", "Fix or stop, board decides"],
          ["**Stalled accounts**", "October", "$0.6M", "Churn at 9%", "11%", "Close the programme"]
        ]
      },
      {
        "type": "callout",
        "tone": "info",
        "text": "The case breaks even at 14% churn, so every gate leaves at least one point of room."
      }
    ]
  },
  "source": "Programme plan (illustrative)"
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
      { "type": "heading", "level": 3, "text": "Q2: Pilot" },
      { "type": "text", "text": "**Gate:** go-live in 30 days" },
      {
        "type": "bullets",
        "items": ["60 new accounts", "Run by the current team", "Bank links for 6 of 10 banks", "Budget: $0.4M"]
      },
      { "type": "heading", "level": 3, "text": "Q3: Scale" },
      { "type": "text", "text": "**Gate:** churn below 13%" },
      { "type": "bullets", "items": ["All new accounts", "Five specialists join", "Bank links for all 10 banks", "Budget: $0.9M"] },
      { "type": "heading", "level": 3, "text": "Q4: Extend" },
      { "type": "text", "text": "**Gate:** churn below 11%" },
      { "type": "bullets", "items": ["Stalled accounts", "Same team, no new hires", "Check-in at day 45", "Budget: $0.6M"] }
    ]
  }
}
```

### Risks

One table, most serious first. The value at stake comes from the sensitivity slide, the trigger is something that can be measured.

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
        "columns": ["Risk", "Value at stake", "Trigger", "Response", "Owner"],
        "rows": [
          ["**Bank links slip**", "$2.4M a year", "Fewer than 6 of 10 live by June", "Manual import, delay phase two", "Product"],
          ["**Specialists hired late**", "$0.7M a year", "Fewer than 3 signed by May", "Borrow from support", "People"],
          ["**Old accounts refuse**", "$0.5M a year", "Under 40% accept by October", "Offer setup at renewal", "Sales"]
        ],
        "highlight_rows": [0]
      }
    ]
  },
  "source": "Programme risk register (illustrative)"
}
```

### Decision

The last slide lists what is being approved. Use `callout-banner` instead when there is a single yes or no.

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
        "columns": ["We ask you to approve", "Amount", "Date", "Condition", "Owner"],
        "rows": [
          ["**Pilot with 60 accounts**", "$0.4M", "1 April", "None", "Customer Success"],
          ["Guided setup for new accounts", "$0.9M", "1 July", "Go-live within 30 days", "Customer Success"],
          ["Setup for stalled accounts", "$0.6M", "1 October", "Churn below 13%", "Product"]
        ],
        "highlight_rows": [0]
      },
      {
        "type": "callout",
        "tone": "info",
        "text": "With a yes today the pilot starts on 1 April. The first gate comes back to you on 30 June."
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

A title line then holds about 55 characters instead of 65. Dark themes suit a dark room and a screen. For a bright room or a printed handout stay with a light one.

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
