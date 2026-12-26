---
'@starside-io/verso-schema': minor
'@starside-io/verso-core': minor
'@starside-io/verso-runtime': minor
'@starside-io/verso-layouts': minor
'@starside-io/verso-themes': minor
'@starside-io/verso-editor': minor
'@starside-io/verso-cli': patch
---

Tighter grouping and stronger type across the layouts:

- Lists keep the height of their text instead of stretching, tiles are sized to their content, and light slides get larger type.
- Short numbers are set at poster size in `stats`, `bento`, `compare` and the one-third layouts, with their unit at half size. `quote` scales with the length of the quote.
- `timeline` reads left to right under one line for up to five milestones. `roadmap` lanes stay level when a header wraps. `agenda` can track the current topic with `agenda_current`.
- New `--color-title` token: on dark themes titles use the body ink and primary is kept for emphasis. Darker pages and lighter cards in `verso-neon` and `verso-mars`, lighter card fills in `verso-forest` and `verso-warm`.
- Curly quotes, true minus signs and non-breaking spaces between number and unit at render time. Table header and cells line up, with one numeral style per column.
- The source of the only chart on a slide sits where the slide source goes.
- Covers and closings carry a neutral band instead of rising columns.
