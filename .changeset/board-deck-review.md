---
"@starside-io/verso-schema": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-build": patch
"@starside-io/verso-editor": patch
"@starside-io/verso-cli": minor
---

Fix what a review of a full board deck found.

- Waterfall charts no longer paint every decrease red. Steps are neutral, `favorable` says which direction is good news, `tones` colors single bars, and a highlighted step is primary like in every other chart.
- A chart with an `aspect` spans its column when the height runs out. `label_width` lines a column chart up with a table of the same categories below it.
- Chart annotations stand clear of the value they are about, tied to it by a short line. The names of bars get the width they need, and wrapped labels are balanced.
- Gantt columns are shaded instead of ruled, so no line runs through a label. Bars sit level with their row names in rows of any height, and labels stay under their milestone near the right edge.
- Every node of a driver tree has the same two lines.
- The text of a table starts and ends on the edges of its column. Tinted rows hang out over both, and a highlight no longer turns every cell bold. Cells with several numbers on lines of their own align like other numbers.
- The names of roadmap arrows line up with the lanes below.
- Bodies start on one line under the title unless they are very short, and keep at least 40px to the source line.
- Only a number and its unit stay on one line. Table cells, callouts and roadmap lanes balance their lines.
- PDF, PNG and snapshot exports of several chart slides no longer time out.
