# Validation

Two checks, in this order. `verso validate` reads the files, `verso snapshot` renders the slides. The first proves structure only: names, counts and files. Whether the titles are true, the numbers agree and the slides look good comes from reading them, with the checklist in [review.md](review.md). A deck is finished when both are clean and the checklist is done.

## `verso validate --json`

Each issue has a `severity`, a stable `code`, the `slideId` (the file is `slides/<slideId>.json`), a `path` inside that file such as `slots.left[0].text`, a `message` and often a `hint`.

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

Three more warnings come without a measure of their own:

- "Text runs 40px past the slide's side edge": a long unbroken word or URL, a table with too many columns, or a fixed width in custom markup.
- "Block svg at body:0 renders with no visible size": custom markup without a size. Give the SVG a `viewBox`.
- "Text was shrunk to 88% to fit": the same as `fitScale` 0.88.

Statement layouts are sparse on purpose and never get the `fillRatio` warning: <!-- insert-inline: fill-exempt -->. On the others, a low value on a keynote slide can be what you want. Look at it and decide.

A high `fillRatio` does not prove that a slide looks good: a stretched card counts as filled. The full result is also in `report.json` next to the images.

The text adapts before anything shrinks. Slides with up to 40 words get larger type, slides with 130 words or 22 items and more get smaller type. This is automatic and does not show up in `fitScale`. Do not rely on it: a slide holds far less than a document page. Body text is 30px on a 1920x1080 canvas and a title line fits about 65 characters.

### What the numbers cannot see

Open every sheet and ask:

1. Do three neighbours look alike? Change the middle one.
2. Is anything cut off, overlapping, or touching an edge?
3. Are columns balanced, or does one end halfway down?
4. Does each title fit on two lines, without a single word on the last one?
5. On each chart, is the highlighted mark the one the title talks about?
6. Do icons, images and drawings show up?
7. Is any sample text left from an example?

After a fix, render only what changed: `verso snapshot --slides cost-gap,options --json`. This writes `sheet-partial-1.png` and `report-partial.json`, and leaves the sheets of the last full run alone. Those are then out of date, so finish with a full run.
