---
"@starside-io/verso-editor": minor
---

Layouts and slots are now first-class in the editor.

- Layout picker with wireframe thumbnails, usage advice and search. Switching a layout carries every block into the new slots and says what moved.
- New slides start from a layout and are valid immediately. Creating or duplicating a slide works for every layout.
- The inspector groups blocks by slot, adds blocks to a slot, moves them between slots, and converts positional slides to slots, one at a time or for the whole deck.
- Live validation: an issues panel, marks in the slide list and messages in the inspector. An edit with errors is kept and saved once it is fixed.
- Chart data can be pasted from a spreadsheet, highlights are picked from a list, and find and replace covers chart, card and embed text.
- Tags, agenda visibility, paths and color overrides can be edited per slide, and color overrides per deck.
- Fixes: icons load under `verso edit`, and bullet inputs keep focus while typing.
