# Validation

Two checks, in this order. `verso validate` reads the files, `verso snapshot` renders the slides. The first proves structure only: names, counts and files. Whether the titles are true, the numbers agree and the slides look good comes from reading them, with the checklist in [review.md](review.md). A deck is finished when both are clean and the checklist is done.

## `verso validate --json`

Each issue has a `severity`, a stable `code`, the `slideId` (the file is `slides/<slideId>.json`), a `path` inside that file such as `slots.left[0].text`, a `message` and often a `hint`.

The command exits with 0 when there are only warnings. `verso validate --strict` exits with 1 on warnings too. It runs the same checks and prints the same issues: only the exit code differs. Make it the last run before you deliver, and use it in scripts and CI.

### Errors

The deck is broken or will lose content. Always fix them.

<!-- insert: errors -->

### Warnings

The deck renders but will read badly. Fix them, or have a reason you could give the user.

<!-- insert: warnings -->

The slide `source` is the default. A chart's own `source` is accepted in its place, and is meant for two charts from different places on one slide. A table of plans, risks or decisions names the document it comes from ("Programme plan, January 2027").

## `verso snapshot --json`

Writes contact sheets (`sheets`) and one full-size PNG per slide (`slides[].file`), and measures every slide. Entries with a non-empty `warnings` list come first in your attention.

<!-- insert: measures -->

Four more warnings come without a measure of their own:

- "Text runs 40px past the slide's side edge": a long unbroken word or URL, a table with too many columns, or a fixed width in custom markup.
- "Block svg at body:0 renders with no visible size": custom markup without a size. Give the SVG a `viewBox`.
- "Text was shrunk to 88% to fit": the same as `fitScale` 0.88.
- "Chart too flat (chart at body:0): its drawing is 178px high, below the 240px minimum": a wide chart that shares its slide with a table or text. Drop a table row or a sentence, or give the chart its own slide.

Statement layouts are sparse on purpose and never get the `fillRatio` warning: <!-- insert-inline: fill-exempt -->. On the others, a low value on a keynote slide can be what you want. Look at it and decide.

A high `fillRatio` does not prove that a slide looks good. It counts ink only: the empty part of a card or a tile adds nothing, and a short body that sits near the middle of the slide is fine. The full result is also in `report.json` next to the images.

The text adapts before anything shrinks. Slides that leave room are set up to 25% larger, slides with 130 words or 22 items and more get smaller type. The title stays in place and the body starts on the same line under it. Only a body that leaves more than a third of its height free moves down. Never pad a slide, add blank lines or set `align` to fill it. This is automatic and does not show up in `fitScale`. Do not rely on it: a slide holds far less than a document page. Body text is 30px on a 1920x1080 canvas and a title line fits about 60 characters.

### What the numbers cannot see

Open every sheet and ask:

1. Do three neighbours look alike? Change the middle one.
2. Is anything cut off, overlapping, or touching an edge?
3. Are columns balanced, or does one end halfway down?
4. Does each title fit on two lines, without a single word on the last one?
5. On each chart, is the highlighted mark the one the title talks about?
6. Do icons, images and drawings show up?
7. Is any sample text left from an example?
8. Do table cells and chart labels break well? A single short word on the last line, or a unit cut off from its number, is not reported by either command.
9. Do colors say what the title says, or does good news appear in red? In a `waterfall` set `favorable`.
10. Is each plot tall enough to compare its bars, above all a chart that shares the slide with a table?

After a fix, render only what changed: `verso snapshot --slides cost-gap,options --json`. This writes `sheet-partial-1.png` and `report-partial.json`, and leaves the sheets of the last full run alone. Those are then out of date, so finish with a full run.
