---
name: verso-presentation
description: "Create, edit, review and export presentations with Verso, a JSON-driven slide deck system (CLI: @starside-io/verso-cli). Use this skill whenever the user wants to build, author, scaffold, edit, restructure, theme, preview or export a slide deck or presentation, including turning a Markdown outline or a document into slides, producing a PDF, HTML or PNG export, applying a theme or brand colors, adding charts or tables, or making one deck serve several audiences. Trigger when the user mentions Verso, asks for slides, a deck, a pitch or a readout and Verso is available, references a deck.json, slides/*.json or verso.config.ts file, or asks about slide layouts, blocks or themes. Also use it when the user has a Markdown file and wants slides out of it without naming a tool, and Verso is installed or installable."
---

# Verso presentations

Verso turns JSON into slides. A deck is a folder: `deck.json` (title, theme, audience paths, slide order) and one file per slide in `slides/<id>.json`. You choose a layout and fill its named slots with blocks. Verso does the typography, spacing, colors and exports. People can keep editing the same files in a visual editor.

The user trusts you with how they look in front of an audience. The goal is a deck a senior consultant would present: a clear argument, one message per slide, evidence on the slide, and a layout that fits each message. A deck that merely validates is not finished.

## Before you start

- Check the CLI with `verso --version`. If it is missing, ask before running `npm install -g @starside-io/verso-cli`.
- If `verso layouts` is an unknown command, the CLI is older than this skill. Ask the user to update it.
- For an existing deck, read `deck.json` and run `verso validate --json` and `verso snapshot --json` first, so you know what you are changing.

Never write a layout, slot, block or field name from memory. Look it up in the CLI or in the references below.

## The loop

### 1. Brief

You need four things: the audience, the decision or message they should leave with, the length, and the theme. Take what the request already says and ask for the rest in one batch. If you cannot ask, choose, and state your assumptions at the end.

A requested slide count includes the cover, the dividers and the closing slide. Plan for them.

Also ask for the data. Do not invent figures, quotes, customers or sources on your own. When the user asks for invented or sample numbers, build a small model first: one table of base numbers (customers, price, cost, growth) from which every figure in the deck is computed. Then totals agree from slide to slide. Label every source "Illustrative data".

### 2. Storyline

Write the deck as a list of action titles before you touch any JSON. An action title is a full sentence that states the takeaway:

| Topic title (no) | Action title (yes) |
| --- | --- |
| Churn analysis | Onboarding drives more churn than price and support combined |
| Our options | Guided setup beats hiring and discounts on cost and speed |
| Timeline | Savings start in the third quarter because the pilot uses existing staff |

- Answer first. The second slide holds the recommendation, then come the reasons, then the evidence for each reason, then what happens next.
- One message per slide. A title with "and" in the middle is often two slides.
- Read only the titles, in order. They must tell the whole story to someone who sees nothing else. Rewrite until they do.
- End with the decision or the next steps, not with "Thank you".

For more than about eight slides, show the user this list before you build. If you cannot ask, proceed and put the list in your final message.

### 3. Layouts

Run `verso layouts --json`. For each title, name the shape of its content and pick the layout whose `whenToUse` describes it:

- Numbers become a `chart` block or a stat layout (`big-number`, `stats`, `kpi-band`), never bullets.
- Comparisons become `compare`, a `table`, or `quad`.
- Sequences become `process`, `timeline` or `roadmap`.
- A list of points is the last resort, not the default.

A content slide in a board deck has three parts: the claim (the title), the evidence (a chart, a table, figures) and the "so what" (a takeaway column or a `callout`). These combinations carry most business decks:

| Slide | Build it as |
| --- | --- |
| Recommendation | `kpi-band`: ask, return and payback as cards, the reasons as bullets below |
| Market or problem | `one-third-right`: chart left, "What it means" right |
| Options | `content`: `table` with the criteria as columns and the chosen row in `highlight_rows`, `callout` below |
| Unit economics, bridge | `one-third-left`: how to read it left, `waterfall` right |
| Sensitivity | `one-third-right`: `bar` chart, largest swing first, the break-even point beside it |
| Plan | `timeline`: one step per phase, each with its gate and a short list |
| Risks | `content`: `table` with risk, trigger, response and owner. Not four boxes with a word in each |
| Decision | `callout-banner`: what is asked, the amount, the date, what happens next |

Then check the sequence:

- Never the same layout three slides running, and none on more than about a third of the deck.
- Open with a `cover`. Add an `agenda` from about twelve slides on.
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

- `source` goes on every slide that shows data. Use the field, not a text block and not `notes`. A chart's own `source` is only for two charts from different places on one slide.
- `header` is the kicker and the section tracker: the same words on all slides of one part, on every content slide or on none.

Read the description of every slot before you fill it. In grid and flow layouts (`quad`, `icon-grid`, `bento`, `kpi-band`, `process`, `roadmap`) **one block is one cell**, so a cell with a heading and a sentence is one `card`. In `stats` and `timeline` every heading starts a new cell, and the blocks after it belong to it. Give every cell of a row the same structure and the same number of lines.

A slide is a fixed 1920x1080 canvas with 30px body text. It holds far less than a page:

- Titles take at most two lines of about 65 characters. Aim for one line, stop at 90 characters.
- At most 5 bullets per list. Bullets are parallel fragments, not sentences with a full stop.
- Bold the key phrase only.
- Text beside a chart says what the numbers mean. It does not repeat them.
- Numbers agree everywhere: a total on one slide equals the sum on another.
- Explanations, caveats and method go to `notes`.
- Too much text? Split the slide. Type sizes are not yours to set, and Verso shrinking them for you is a failure (see `fitScale` below).

### 5. Validate

`verso validate --json`. Fix every error and every warning. `slideId` names the file and `path` the field. All codes and fixes are in [references/validation.md](references/validation.md).

A clean result proves structure only: names, counts, files. Whether a title is true, the argument holds and the slide looks good comes from reading the slides.

### 6. Look

`verso snapshot --json`, then **open the images in `sheets`** and read them. Open the full-size `file` of every slide that has `warnings` or looks off in the thumbnail, and of every chart and table. If you cannot open images, say so to the user instead of claiming the deck looks right.

Check, in this order:

1. `overflowPx` above 0: content is cut off. `overflowBlock` names the block.
2. `fitScale` below 1: Verso shrank the whole slide, title included. Treat it as an error. Cut words or split the slide until it is 1.
3. Near-empty slides (`fillRatio` below 0.35). Change the layout or merge the slide. Do not pad.
4. Monotony: neighbours that look alike.
5. Columns that are misaligned or unbalanced, cells with different line counts.
6. Charts: does the kind match the message, and is the highlighted mark the one in the title?
7. The titles once more, against what the slides now show.

Fix, validate, and render the changed slides again with `--slides a,b` (this writes `sheet-partial-1.png`). Finish with one full snapshot. Repeat until nothing is left to fix. **Never report a deck as done without having looked at it.**

### 7. Deliver

`verso build` writes one PDF per audience path to `dist/`. Use `--format html` for self-contained files, also one per path, and `--format png` for images. Tell the user where the files are, list your assumptions and any illustrative data, and offer `verso edit` for changes by hand.

## Starting from a Markdown outline

`verso new slide --from outline.md` makes one slide per `#` heading. Treat the result as raw material: every slide has the `content` layout and a topic title. Continue with step 2 on the imported slides. Rewrite titles, change layouts, turn number lists into charts.

## Several audiences

Only when there really are several, declare `paths` in `deck.json` and tag slides with `path_include`. Every path must work as a deck of its own, so check the storyline and the snapshot per path. See [references/path-branching.md](references/path-branching.md).

## Custom drawings

The `svg` and `html` blocks are for a diagram that no chart, table or layout can express, perhaps one per deck. Start from the recipe in [references/diagrams.md](references/diagrams.md), use the theme variables (`var(--color-primary)`), never hex values, and always check the image.

## When something goes wrong

| Symptom | Fix |
| --- | --- |
| A slide overflows or was shrunk | Cut words first. Then a roomier layout, then two slides. |
| A slide looks empty | `big-number`, `quote`, `hero` or `callout-banner`, or merge it into its neighbour. |
| `content-*` errors in an older deck | Run `verso migrate`, then adjust the slots. |
| Columns of unequal height | Give both sides the same structure, or use a one-third layout. |
| A table is too dense | Keep the rows and columns the title needs. The rest goes to `notes` or an appendix. |
| A chart says nothing | Add `highlight`, sort it, or rewrite the title until the chart proves it. |
| The deck feels repetitive | List the layouts in order and change the middle of every run. |

## Do not

- Invent layout, slot, block or icon names.
- Write walls of bullets, or bullets that repeat the title.
- Put a card around everything. Cards are for discrete units in a grid.
- Put an icon on every bullet.
- Add badges, bars and dividers as decoration.
- Use more than two sizes of emphasis on one slide.
- Use em-dashes in slide text. Use a comma, a colon or two sentences.
- Change the theme or colors from slide to slide.
- Leave sample text or placeholder images in a finished deck.

## References

| File | Read it when |
| --- | --- |
| [references/layouts.md](references/layouts.md) | Choosing a layout, filling its slots |
| [references/blocks.md](references/blocks.md) | Writing any block |
| [references/charts.md](references/charts.md) | Showing numbers |
| [references/validation.md](references/validation.md) | Fixing issues, reviewing images |
| [references/commands.md](references/commands.md) | Looking up flags and JSON results |
| [references/themes.md](references/themes.md) | Choosing a theme, brand colors and fonts |
| [references/path-branching.md](references/path-branching.md) | Several audiences |
| [references/diagrams.md](references/diagrams.md) | Drawing an architecture or flow diagram |
| [references/features.md](references/features.md) | Every slide field, source, footer, agenda, variables, watermark, images |

[assets/example-deck](assets/example-deck) is a complete ten-slide deck that follows these rules. Copy its habits, not its text.
