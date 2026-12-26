# Validation

Two checks, in this order. `verso validate` reads the files, `verso snapshot` renders the slides. A deck is finished when both are clean and you have looked at the images.

## `verso validate --json`

Each issue has a `severity`, a stable `code`, the `slideId` (the file is `slides/<slideId>.json`), a `path` inside that file such as `slots.left[0].text`, a `message` and often a `hint`.

### Errors

The deck is broken or will lose content. Always fix them.

<!-- insert: errors -->

### Warnings

The deck renders but will read badly. Fix them, or have a reason you could give the user.

<!-- insert: warnings -->

## `verso snapshot --json`

Writes contact sheets (`sheets`) and one full-size PNG per slide (`slides[].file`), and measures every slide. Entries with a non-empty `warnings` list come first in your attention.

| Measure | Warns | Usual fix |
| --- | --- | --- |
| `overflowPx` | above 0 | Content is cut off in every export. Shorten the text, move a block to another slot, choose a roomier layout, or split the slide. |
| `fillRatio` | below 0.35 | The slide is nearly empty. Use a layout made for little content (`big-number`, `quote`, `callout-banner`), or merge it with its neighbour. Never pad it. |
| `minFontPx` | below 14 | Text is too small to read. Cut table rows, words or chart categories. |
| `wordCount` | never | Above roughly 90 words, the slide is a document. Move detail to `notes`. |

`stats`, `hero`, `timeline` and `callout-banner` hold little on purpose and can be flagged for a low `fillRatio`. Judge those by eye. In the other direction, a high `fillRatio` does not prove that a slide looks good: a stretched card counts as filled.

### What the numbers cannot see

Open every sheet and ask:

1. Do three neighbours look alike? Change the middle one.
2. Is anything cut off, overlapping, or touching an edge?
3. Are columns balanced, or does one end halfway down?
4. Does each title fit on two lines, without a single word on the last one?
5. On each chart, is the highlighted mark the one the title talks about?
6. Do icons and images show up? A wrong icon name leaves a gap.
7. Is any sample text left from an example?

After a fix, render only what changed: `verso snapshot --slides cost-gap,options --json`.
