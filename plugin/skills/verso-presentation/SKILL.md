---
name: verso-presentation
description: "Create, edit, review and export presentations with Verso, a JSON-driven slide deck system (CLI: @starside-io/verso-cli). Use this skill whenever the user wants to build, author, scaffold, edit, restructure, theme, preview or export a slide deck or presentation, including turning a Markdown outline or a document into slides, producing a PDF, HTML or PNG export, applying a theme or brand colors, adding charts or tables, or making one deck serve several audiences. Trigger when the user mentions Verso, asks for slides, a deck, a pitch or a readout and Verso is available, references a deck.json, slides/*.json or verso.config.ts file, or asks about slide layouts, blocks or themes. Also use it when the user has a Markdown file and wants slides out of it without naming a tool, and Verso is installed or installable."
---

# Verso presentations

Verso turns JSON into slides. A deck is a folder: `deck.json` (title, theme, audience paths, slide order) and one file per slide in `slides/<id>.json`. You choose a layout and fill its named slots with blocks. Verso does the typography, spacing, colors and exports. People can keep editing the same files in a visual editor.

The user trusts you with how they look in front of an audience. The goal is a deck a senior consultant or a good keynote speaker would present: a clear argument, one message per slide, numbers that hold up, and a layout that fits each message. A deck that merely validates is not finished.

## Before you start

- Check the CLI with `verso --version`. If it is missing, ask before running `npm install -g @starside-io/verso-cli`.
- If `verso layouts` is an unknown command, the CLI is older than this skill. Ask the user to update it.
- For an existing deck, read `deck.json` and run `verso validate --json` and `verso snapshot --json` first, so you know what you are changing.

Never write a layout, slot, block or field name from memory. Look it up in the CLI or in the references below.

## The loop

### 1. Brief

You need four things: the audience, the decision or message they should leave with, the length, and the theme. Take what the request already says and ask for the rest in one batch. If you cannot ask, choose, and state your assumptions at the end.

Then pick the register from the brief, because it decides most of what follows. Say which one you chose.

- **Board deck**: read, sent around or discussed at a table. It argues with evidence. This is the default, and the steps below describe it.
- **Keynote**: an all-hands, a launch, a talk on a stage. It works in beats of statement, number, proof and pause: few words, pictures, one thing per slide, no agenda, larger type, often a dark theme.

A requested slide count includes the cover, the dividers and the closing slide. Plan for them.

Also ask for the data. Do not invent figures, quotes, customers or sources on your own. When the user asks for invented or sample numbers, build a small model first: one table of base numbers (customers, price, cost, growth) from which every figure in the deck is computed. Then totals agree from slide to slide. Keep it in `model/` beside the deck. Label every source "Illustrative data".

### 2. Storyline

Write the deck as a list of action titles before you touch any JSON. An action title is a full sentence that states the takeaway:

| Topic title (no) | Action title (yes) |
| --- | --- |
| Churn analysis | Onboarding drives more churn than price and support combined |
| Our options | Guided setup cuts churn the most, for $0.8M more than self-service |
| Timeline | Savings start in the third quarter because the pilot uses existing staff |

- Answer first. The slide after the cover is the executive summary: the recommendation, what it returns, what has to be true. Then come the reasons, the evidence for each, and what happens next. A keynote opens with its message instead and earns it beat by beat.
- One message per slide. A title with "and" in the middle is often two slides.
- Read only the titles, in order. They must tell the whole story to someone who sees nothing else. Rewrite until they do.
- End with the decision or the next steps, not with "Thank you".

If the deck argues with numbers, read [references/logic.md](references/logic.md) now. Baselines, gates, payback and dates are decided in the storyline, and a wrong one costs a rebuild later.

For more than about eight slides, show the user this list before you build. If you cannot ask, proceed and put the list in your final message.

### 3. Layouts

Run `verso layouts --json`. For each title, name the shape of its content and pick the layout whose `whenToUse` describes it:

- Numbers become a `chart` block or a stat layout (`big-number`, `stats`, `kpi-band`), never bullets.
- Comparisons become `compare`, a `table` (with Harvey balls for scores by judgement), or a `matrix` block for two criteria.
- Sequences become `process`, `timeline` or `roadmap`, and a `gantt` block when activities overlap.
- A result and what drives it becomes a `driver-tree` block.
- A list of points is the last resort, not the default.

A content slide in a board deck has three parts: the claim (the title), the evidence (a chart, a table, figures) and the "so what" (a takeaway column or a `callout`, next to every chart). These combinations carry most **board decks**. [references/patterns.md](references/patterns.md) has the ones that go wrong most often as complete slides:

| Slide | Build it as |
| --- | --- |
| Executive summary, right after the cover | `executive-summary`: the answer, three or four findings, the ask. `kpi-band` when ask, return and payback say it all |
| Market or problem | `one-third-right`: chart left, "What it means" right |
| Options | `content`: `table` with figures, Harvey balls (`:harvey-75:`) for what is judged, and the chosen row in `highlight_rows`. Rows: doing nothing with its cost, the proposal, its strongest challenger |
| Priorities on two criteria | `one-third-right`: `matrix` with one highlighted item, "So what" right |
| Root cause, or where a target comes from | `content`: `driver-tree` with a tone on the one path that matters |
| Unit economics, bridge | `one-third-left`: how to read it left, `waterfall` right, with `favorable` set to the direction that is good news |
| Sensitivity | `one-third-right`: `bar` chart of what each miss costs, largest first. Beside it what is left under plan, worst miss and all misses, for the proposal and its challenger |
| Cash and payback | `content`: `column` chart of cumulative cash, a line on what payback includes |
| Target met or missed | `one-third-right`: chart with `reference_lines` for the target or break-even |
| Plan by phase | `roadmap`: a column per phase with its gate and a short list. `timeline` only for dated milestones with one line each |
| Plan with overlapping workstreams | `content`: `gantt`, up to nine rows and a `legend`, `primary` on the rows the title is about |
| Money in tranches | `content`: `table` with today, plan and gate side by side, and what happens if the gate is missed |
| Risks | `content`: `table` with risk, value at stake, trigger, response and owner. Never `quad` |
| Decision | `content`: `table` with what is approved, amount, date, condition and owner, and the total commitment. `callout-banner` for a single yes or no |

A **keynote** is built from beats. Pictures, theme scale and rhythm are in [references/patterns.md](references/patterns.md#keynote):

| Beat | Build it as |
| --- | --- |
| Statement | `picture-fill`, `hero` or `title-only`: one sentence of three to ten words |
| Number | `big-number`: the figure and what it counts |
| Proof | `one-third-right` or `content`: one chart, one highlight, a line of text |
| Contrast or pause | `compare` with three short items a side, a `quote`, or a picture with one line |
| Way forward | `roadmap` or `process`: two or three short items per step |
| Call to act | `title-only` or `picture-fill`: what everyone does next, in the words of the opening |

Then check the sequence:

- Never the same layout three slides running, and none on more than about a third of the deck.
- Open with a `cover`. A board deck gets an `agenda` from about twelve slides on, a keynote never.
- Use `section` or `chapter` dividers only above about 20 slides, or when the parts are clearly separate. Below that, `header` names the part on every slide.
- Dense slides and light slides alternate. A `quote` or `big-number` after two heavy slides lets the room breathe.

### 4. Write

```bash
verso init my-deck --template blank && cd my-deck
verso layouts one-third-right --json      # slots and a complete example
verso blocks chart --json                 # fields and examples
```

`deck.json` holds what is the same on every slide. For business decks use the `verso-executive` theme (the default is `verso-slate`, [references/themes.md](references/themes.md) has a picker) and always a footer:

```json
{
  "title": "Fixing onboarding would halve our churn",
  "schema_version": 2,
  "theme": "verso-executive",
  "footer": { "text": "Harbor Accounting", "page_format": "n / total" },
  "slide_order": ["cover", "recommendation", "churn-drivers"]
}
```

Write one file per slide and list the ids in `slide_order`. Start each slide from the example of its layout and replace all of its text. `verso new slide <id> --layout <name>` does the copying for you.

```json
{
  "$schema": "../.verso/schema/slide.json",
  "id": "churn-drivers",
  "header": "Why customers leave",
  "title": "Onboarding drives more churn than price and support combined",
  "layout": "one-third-right",
  "slots": {
    "left": [
      {
        "type": "chart",
        "kind": "bar",
        "categories": ["Onboarding", "Integrations", "Price", "Support"],
        "series": [{ "name": "Share of churned accounts", "values": [38, 21, 17, 12] }],
        "unit": "%",
        "highlight": { "category": "Onboarding" }
      }
    ],
    "right": [
      { "type": "heading", "level": 3, "text": "What it means" },
      { "type": "text", "text": "Fixing **the first 60 days** matters more than a discount." }
    ]
  },
  "source": "Exit survey, 412 accounts, 2025",
  "notes": "The other 12% gave no single reason."
}
```

- `source` goes on every slide that shows data. Use the field, not a text block and not `notes`. A chart's own `source` is for two charts from different places on one slide. An invented quote says "(illustrative)" in its `attribution`.
- `header` is the kicker and the section tracker: three to five parts per deck, the same words on all slides of one part, on every content slide or on none. The summary and the decision may carry their own word ([details](references/features.md#kicker)).

Read the description of every slot before you fill it. In grid and flow layouts (`quad`, `icon-grid`, `bento`, `kpi-band`, `process`, `roadmap`) **one block is one cell**, so a cell with a heading and a sentence is one `card`. In `stats` and `timeline` every heading starts a new cell, and the blocks after it belong to it. Give every cell of a row the same structure and the same number of lines.

A slide is a fixed 1920x1080 canvas with 30px body text. It holds far less than a page. [How much fits](references/layouts.md#how-much-fits) has measured limits per layout and block. In short:

- Titles take at most two lines. Up to 60 characters are safe on one line, stop at 90. `\n` breaks a title where you want it.
- At most 5 bullets per list. Bullets are parallel fragments, not sentences with a full stop.
- Bold the key phrase only.
- Text beside a chart says what the numbers mean. It does not repeat them.
- Method and delivery cues go to `notes`. A caveat, condition or definition that would change the decision goes on the slide.
- Say on the slide what is cash and what is not: hours saved, avoided cost and revenue are not cash.
- Too much text? Split the slide. Verso shrinking the type for you is a failure (see `fitScale` below).

### 5. Validate

`verso validate --json`. Fix every error and every warning. `slideId` names the file and `path` the field. All codes and fixes are in [references/validation.md](references/validation.md). `verso validate --strict` also exits non-zero on warnings: it has to pass before you deliver. A clean result proves structure only: names, counts, files.

### 6. Look

`verso snapshot --json`, then **open the images in `sheets`** and read them. Open the full-size `file` of every slide that has `warnings` or looks off in the thumbnail, and of every chart and table. If you cannot open images, say so to the user instead of claiming the deck looks right.

Check, in this order:

1. `overflowPx` above 0: content is cut off. `overflowBlock` names the block.
2. `fitScale` below 1: Verso shrank the whole slide, title included. Treat it as an error. Cut words or split the slide until it is 1.
3. Near-empty slides (`fillRatio` below 0.35, statement layouts exempt), and one-line bullets with wide gaps between them. Change the layout or merge the slide. Do not pad.
4. Monotony: neighbours that look alike.
5. Columns that are misaligned or unbalanced, cells with different line counts, a single word left on the last line of a cell or label.
6. Charts: does the kind match the message, is the highlighted mark the one in the title, and does any color call good news bad?
7. The titles once more, against what the slides now show.

Fix, validate, and render the changed slides again with `--slides a,b` (this writes `sheet-partial-1.png`). Finish with one full snapshot. Repeat until nothing is left to fix. **Never report a deck as done without having looked at it.**

### 7. Review yourself

Go through [references/review.md](references/review.md), or hand the deck to the `verso-deck-reviewer` agent if you can start one. Fix every "must fix" and "should fix", then repeat steps 5 and 6. The costly mistakes are in the logic, not in the pixels:

- Recompute every headline number from the deck's own data, and name the baseline of every percentage.
- Hold each gate, target and recommendation against today's figures and the sensitivity, options and risk slides. A gate below break-even is wrong, and so is one that passes when the phase achieves nothing. Set all gates to their minimum at once: the case still has to break even.
- Compute "if we stop" with the failed results, and funding needs in real cash. Stress the runner-up like the proposal, and say what stops wherever something is closed or converted.
- Compare the dates and conditions of plan, gates, risks and decision.
- Every title is the conclusion its own slide proves. If the table argues otherwise, change the title or the analysis.
- Read all `notes`, and move what decides something onto the slide.

### 8. Deliver

`verso build` writes one PDF per audience path to `dist/`. Use `--format html` for self-contained files, also one per path, and `--format png` for images. Tell the user where the files are, list your assumptions and any illustrative data, and offer `verso edit` for changes by hand. If a script generated the slides, warn that running it again overwrites those changes. List every date, guarantee or commitment you made up on their behalf ("no jobs are cut") under **Confirm before presenting**.

## Starting from a Markdown outline

`verso new slide --from outline.md` makes one slide per `#` heading. Treat the result as raw material: every slide has the `content` layout and a topic title. Continue with step 2 on the imported slides. Rewrite titles, change layouts, turn number lists into charts.

## Several audiences

Only when there really are several, declare `paths` in `deck.json` and tag slides with `path_include`. Every path must work as a deck of its own, so check the storyline and the snapshot per path, then compare the paths: a material risk, failed test or condition shown to one audience must not be missing for another. See [references/path-branching.md](references/path-branching.md).

## Custom drawings

The `svg` and `html` blocks are for a diagram that no chart, table or layout can express, perhaps one per deck. Start from the recipe in [references/diagrams.md](references/diagrams.md), use the theme variables (`var(--color-primary)`), never hex values, and always check the image.

## When something goes wrong

| Symptom | Fix |
| --- | --- |
| A slide overflows or was shrunk | Cut words first. Then a roomier layout, then two slides. |
| A slide looks empty | `big-number`, `quote`, `hero` or `callout-banner`, or merge it into its neighbour. |
| `content-*` errors in an older deck | Run `verso migrate`, then adjust the slots. |
| Columns of unequal height | Give both sides the same structure, or use a one-third layout. |
| A table is too dense | Keep the rows and columns the title needs. The rest goes to an appendix. |
| `Navigation timeout` from `snapshot` or `build` | A browser fault, see [validation.md](references/validation.md#verso-snapshot---json). |
| A chart says nothing | Add `highlight`, sort it, or rewrite the title until the chart proves it. |

## Do not

- Write walls of bullets, or bullets that repeat the title.
- Decorate: cards are for discrete units in a grid, and icons on every bullet, badges, bars and dividers add nothing.
- Pile up emphasis of your own (bold, highlight, extra heading levels). The sizes a layout brings, as in `bento` or `roadmap`, are fine.
- Use em-dashes in slide text. Use a comma, a colon or two sentences.
- Change the theme or colors from slide to slide.
- Invent an image URL. Draw an SVG into `assets/` ([how](references/patterns.md#pictures-you-draw-yourself)) or choose a layout without a picture.
- Leave sample text or placeholder images in a finished deck.

## References

| File | Read it when |
| --- | --- |
| [references/layouts.md](references/layouts.md) | Choosing a layout, filling its slots, how much fits |
| [references/patterns.md](references/patterns.md) | Building a summary, options, sensitivity, cash, plan, gate, risk or decision slide, or a keynote |
| [references/logic.md](references/logic.md) | The deck argues with numbers or asks for a decision |
| [references/blocks.md](references/blocks.md) | Writing any block |
| [references/charts.md](references/charts.md) | Showing numbers |
| [references/validation.md](references/validation.md) | Fixing issues, reviewing images |
| [references/review.md](references/review.md) | Checking a draft before it is done |
| [references/commands.md](references/commands.md) | Looking up flags and JSON results |
| [references/themes.md](references/themes.md) | Choosing a theme, brand colors and fonts |
| [references/path-branching.md](references/path-branching.md) | Several audiences |
| [references/diagrams.md](references/diagrams.md) | Drawing an architecture or flow diagram |
| [references/features.md](references/features.md) | Every slide field, source, footer, agenda, variables, watermark, images |

[assets/example-deck](assets/example-deck) is a complete ten-slide deck that follows these rules. Copy its habits, not its text.
