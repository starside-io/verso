---
"@starside-io/verso-cli": minor
"@starside-io/verso-build": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-viewer": minor
"@starside-io/verso-editor": minor
---

The skill, the editor and the checks catch up with the design system.

- The viewer and the editor preview show the errors of a broken slide in its place instead of failing to load. Exports still refuse such a deck.
- The editor edits the deck footer, the source line, `hide_footer`, and the fonts, type scale and corner radius of project themes. Find and replace covers the source line.
- `verso validate` warns about unknown icon names, slides with a chart or table but no `source`, and decks of six or more slides without a `footer`. `verso init` templates have page numbers.
- `verso snapshot` names the block that overflows (`overflowBlock`), warns about blocks without a visible size, leaves the kicker and source line out of `wordCount`, and writes `sheet-partial-<n>.png` and `report-partial.json` with `--slides` so the full sheets survive.
- An exported HTML file printed from the browser shrinks every slide that needs it, not only the visited ones.
- `scaffoldSlide` takes `{ title, placeholders }` and is shared by the CLI, the editor and the dev server.
- The agent skill covers the canvas, `fitScale`, sources, footers, theme choice, slide archetypes and diagrams.
