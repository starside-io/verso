---
"@starside-io/verso-schema": minor
"@starside-io/verso-core": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-layouts": minor
"@starside-io/verso-editor": minor
"@starside-io/verso-viewer": patch
"@starside-io/verso-build": patch
"@starside-io/verso-cli": patch
---

Self-describing layouts with named slots.

- Slides can place blocks by name with `slots` (`{ "left": [...], "right": [...] }`) instead of relying on block order. The flat `content` array keeps working and renders exactly as before.
- Every built-in layout carries metadata: description, when to use it, slots and a complete example. It is available as `layoutCatalog` and as `@starside-io/verso-layouts/catalog.json`.
- New `validateDeck` and `validateSlide` in the runtime report unknown layouts, block types, slots and paths, and slot count or type mismatches, each with a hint.
- New `migrateSlideToSlots` in the layouts package converts a `content` slide to `slots`.
- Blocks in slots are addressed as `left:0.1`. `RenderContext.currentPath` is now a `BlockPath`, whose first element may be a slot name.
- The manifest accepts an optional `schema_version`.

Breaking for code that relied on it: `Slide.parse` is structural only and `layoutRequirements` is no longer exported from the schema package. Call `validateSlide` with a registry instead. The dev server, editor, CLI and builds already do.
