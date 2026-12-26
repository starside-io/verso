---
"@starside-io/verso-schema": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-editor": minor
"@starside-io/verso-cli": minor
"@starside-io/verso-viewer": patch
---

Richer slide content:

- Inline formatting in text fields, slide titles and headers: bold, italic, code, links, strikethrough, highlight, line breaks.
- New `table` block with automatic number alignment, highlights and total rows. Markdown pipe tables import as tables.
- New `svg` and `html` blocks, sanitized at render time, with CSS scoped to the block.
- Bullets can nest one level through `children`.
- Deck variable values are now HTML-escaped when inserted. A variable that carried markup will show it as text.
