---
"@starside-io/verso-schema": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-editor": minor
---

Add a `chart` block: bar, column, stacked, line, area, donut, waterfall and scatter charts drawn as inline SVG at render time. Charts label marks directly, take every color from the theme, support highlights and annotations, and render identically in the viewer and in PDF, HTML and PNG exports. Invalid chart data fails validation with a readable message. The block type `chart` is now reserved: a custom component registered under that name needs a different one.
