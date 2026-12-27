---
"@starside-io/verso-editor": minor
"@starside-io/verso-viewer": minor
---

Drag blocks around, edit every chart option in the form, and recover from broken files.

- Drag a block in the inspector to reorder it, to move it to another slot, or into and out of a card or panel. A slot that does not take the block says why. Alt and the arrow keys do the same.
- Chart form: reference lines, the start of a forecast, and growth brackets. Changing the kind or the data keeps the ones that still apply, and renaming a category or series carries over to them, also with find and replace.
- The editor follows changes made to the deck files by other programs, and recovers without a reload when a broken file is fixed. A broken `deck.json` shows up in the Issues tab while the last good version stays on screen.
- The viewer also reloads when a slide or theme file is added, removed or replaced, and says what is wrong with a `deck.json` it cannot read.
- Fixes: a slide can leave its last path in the Paths view, Escape closes every dialog wherever the focus is, a chart keeps its x axis label when its data changes, and section names sit on the timeline again.
