---
'@starside-io/verso-runtime': minor
'@starside-io/verso-layouts': minor
'@starside-io/verso-build': minor
'@starside-io/verso-viewer': patch
'@starside-io/verso-cli': patch
---

Sparse slides are balanced instead of ending halfway down:

- A slide that leaves more than 18% of its body height free is set in larger type, in steps up to 25%. What is free after that goes above and below the body (45 to 55). Titles, source lines and footers stay where they are. The viewer and all exports use the same measurement. `align.vertical: "top"` turns it off for a slide.
- Tiles, lanes and agenda rows are as tall as their content. `agenda` type grows as the list gets shorter.
- Cards and tiles count towards overflow, so they no longer run into the source line.
- `typography.scale` above 1 applies in full to titles and figures and more softly to body type the more a slide holds, so that full slides are no longer shrunk.
- Figures in `stats` and `kpi-band` stay inside the padding of their tile. A `bento` with a chart keeps a normal height. Charts span their column in flat spaces too.
- `verso snapshot` warns about low fill below 0.15 instead of 0.2.
- The viewer shows icons on every slide. Before, only those of the first slide replaced their placeholders. Slides are measured again when icons arrive.
