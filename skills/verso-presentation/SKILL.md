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

Also ask for the data. Do not invent figures, quotes, customers or sources. If the user wants a sample, write "Illustrative data" as the source.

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
- End with the decision or the next step, not with "Thank you".

For more than about eight slides, show the user this list before you build.

### 3. Layouts

Run `verso layouts --json`. For each title, name the shape of its content and pick the layout whose `whenToUse` describes it:

- Numbers become a `chart` block or a stat layout (`big-number`, `stats`, `kpi-band`), never bullets.
- Comparisons become `compare`, a `table`, or `quad`.
- Sequences become `process`, `timeline` or `roadmap`.
- A list of points is the last resort, not the default.

Then check the sequence:

- Never the same layout three slides running.
- No layout on more than about a third of the deck.
- In decks of 12 or more slides, a `section` or `chapter` slide every 4 to 7 slides.
- Dense slides and light slides alternate. A `quote` or `big-number` after two heavy slides lets the room breathe.

### 4. Write

```bash
verso init my-deck --template blank && cd my-deck
verso layouts one-third-right --json      # slots and a complete example
verso blocks chart --json                 # fields and examples
```

Set the title and theme in `deck.json`, write one file per slide, and list the ids in `slide_order`. Start each slide from the example of its layout and replace all of its text. `verso new slide <id> --layout <name>` does the copying for you.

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
        "highlight": { "category": "Onboarding" },
        "source": "Exit survey, 412 accounts, 2025"
      }
    ],
    "right": [
      { "type": "heading", "level": 3, "text": "What it means" },
      { "type": "text", "text": "Fixing **the first 60 days** matters more than a discount." }
    ]
  },
  "notes": "The other 12% gave no single reason."
}
```

Read the description of every slot before you fill it. In grid and flow layouts (`quad`, `icon-grid`, `bento`, `kpi-band`, `process`, `roadmap`) **one block is one cell**, so a cell with a heading and a sentence is one `card`. In `stats` and `timeline` every heading starts a new cell. Validation cannot detect a heading and its text that landed in two cells. The snapshot shows it.

Text discipline:

- Titles take at most two lines, about 90 characters.
- At most 5 bullets per list. Bullets are parallel fragments, not sentences with a full stop.
- Bold the key phrase only.
- Every chart has its takeaway in the slide title and a `source`.
- Text beside a chart says what the numbers mean. It does not repeat them.
- Numbers agree everywhere: a total on one slide equals the sum on another.
- Explanations, caveats and method go to `notes`.

<!-- design-system: refresh after merge (where a slide's source line goes when there is no chart, footer, default theme) -->

### 5. Validate

`verso validate --json`. Fix every error and every warning. `slideId` names the file and `path` the field. All codes and fixes are in [references/validation.md](references/validation.md).

### 6. Look

`verso snapshot --json`, then **open the images in `sheets`** and read them. Open the full-size `file` of every slide that has `warnings` or looks off in the thumbnail. If you cannot open images, say so to the user instead of claiming the deck looks right.

Check, in this order:

1. Overflow and clipped text.
2. Near-empty slides (`fillRatio` below 0.35). Change the layout or merge the slide. Do not pad.
3. Tiny text.
4. Monotony: neighbours that look alike.
5. Columns that are misaligned or unbalanced.
6. Charts: is the highlighted mark the one in the title?

Fix, validate, and render the changed slides again with `--slides a,b`. Finish with one full snapshot. Repeat until nothing is left to fix. **Never report a deck as done without having looked at it.**

### 7. Deliver

`verso build` writes a PDF per audience path to `dist/`. Use `--format html` for one self-contained file and `--format png` for images. Tell the user where the files are, list your assumptions and any illustrative data, and offer `verso edit` for changes by hand.

## Starting from a Markdown outline

`verso new slide --from outline.md` makes one slide per `#` heading. Treat the result as raw material: every slide has the `content` layout and a topic title. Continue with step 2 on the imported slides. Rewrite titles, change layouts, turn number lists into charts.

## Several audiences

Only when there really are several, declare `paths` in `deck.json` and tag slides with `path_include`. Every path must work as a deck of its own, so check the storyline and the snapshot per path. See [references/path-branching.md](references/path-branching.md).

## Custom drawings

The `svg` and `html` blocks are for a diagram that no chart, table or layout can express, perhaps one per deck. Use the theme variables (`var(--color-primary)`) and `currentColor`, never hex values, and always check the image.

## When something goes wrong

| Symptom | Fix |
| --- | --- |
| A slide overflows | Cut words first. Then a roomier layout, then two slides. Do not shrink the text. |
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
| [references/themes.md](references/themes.md) | Brand colors, overrides |
| [references/path-branching.md](references/path-branching.md) | Several audiences |
| [references/features.md](references/features.md) | Agenda, variables, watermark, transitions, images, custom code |

[assets/example-deck](assets/example-deck) is a complete ten-slide deck that follows these rules. Copy its habits, not its text.
