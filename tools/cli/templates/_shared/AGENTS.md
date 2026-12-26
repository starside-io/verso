# Working on this deck

This folder is a [Verso](https://github.com/starside-io/verso) presentation. `deck.json` holds the title, theme, audience paths and slide order. Each slide is one file, `slides/<id>.json`. You edit JSON; Verso does the layout, the styling and the export.

## The loop

1. **Storyline.** Write the slide titles first, as full sentences that state the takeaway ("Onboarding drives more churn than price"). Read in order, the titles alone must tell the story, answer first. One message per slide.
2. **Layouts.** Run `verso layouts --json` and match each slide's content to a layout's `whenToUse`. Vary them: never the same layout three times running.
3. **Write.** Start from the example of the layout, `verso layouts <name> --json`, and fill its `slots`. Look up block fields with `verso blocks <type> --json`. Never guess a layout, slot, block or field name.
4. **Validate.** `verso validate --json`. Fix every error and warning.
5. **Look.** `verso snapshot --json`, then open the contact sheet images, and the full image of every slide with `warnings`. Fix overflow, `fitScale` below 1 (the slide was shrunk, so cut words or split it), near-empty slides and repetition. Repeat from step 4 until it is clean.
6. **Review.** Recompute every headline number from the deck's own data. Hold each gate and target against the sensitivity and risk slides. Check that every title is what its own slide proves. Fix, and repeat from step 4.
7. **Export.** `verso build` (PDF), or `--format html` / `--format png`. Files land in `dist/`.

A clean `validate` only proves that the files are well formed. Do not call the deck done before you have looked at the images.

## Rules for slides

- Titles: at most two lines. Lists: at most five short, parallel items.
- Numbers become a chart or a stat layout, comparisons a table or `compare`, steps `process`, dated milestones `timeline`, phases with a list each `roadmap`, risks a table.
- `notes` hold method and delivery cues. A condition that would change the decision goes on the slide.
- `header` names the part of the deck: the same words on every slide of a part, three to five parts in all.
- Every slide with a chart or table has its takeaway in the title and a `source` field that says where the data comes from.
- `footer` in `deck.json` draws page numbers. `{}` is enough; it also takes `text`, `logo` and `section`.
- Use cards for discrete units in a grid, not as decoration. The same goes for icons.
- Colors come from the theme. Do not write hex values into slides.
- Keep `slides/<id>.json`, its `id` and the entry in `slide_order` in sync.

## Commands

| Command | Use |
|---------|-----|
| `verso layouts [name]`, `verso blocks [type]`, `verso themes` | What is available, with examples. |
| `verso new slide <id> --layout <name>` | Add a slide that starts from the layout's example. |
| `verso new slide --from outline.md` | Import a Markdown outline, one slide per `#` heading. |
| `verso validate`, `verso snapshot`, `verso build` | Check, look, export. |
| `verso edit`, `verso dev` | Visual editor and live preview for people. |

All but `edit` and `dev` take `--json` and exit non-zero on failure. If `verso` is not on the PATH, run `npm install` here and use `npx verso`.
