---
'@starside-io/verso-runtime': minor
'@starside-io/verso-layouts': minor
'@starside-io/verso-build': minor
'@starside-io/verso-viewer': patch
'@starside-io/verso-cli': patch
---

Lighter HTML exports, and charts and columns that line up:

- The HTML export keeps the one drawing of each chart that shows, instead of all 29. A deck with 18 charts drops from 2.4 MB to 0.7 MB.
- Charts end on the edge of their column. Room for labels is measured with the widths of Inter, the names beside a stacked column chart end at the edge, and a donut gives each side the room its own labels need.
- Columns, tiles and lanes that hold the same types of blocks in the same order share their rows: headings, bullets and table rows start level with their neighbours.
- A sparse body moves down gradually. Before, it jumped by about 60px when 18% of the height was free.
- The descriptions of `image-left` and `image-right` say where the text starts: level with the top of the picture.
- New guide: [Upgrading to v2](https://github.com/starside-io/verso/blob/main/docs/upgrading-to-v2.md).
