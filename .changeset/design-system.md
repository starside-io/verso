---
"@starside-io/verso-layouts": major
"@starside-io/verso-schema": minor
"@starside-io/verso-core": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-themes": minor
"@starside-io/verso-build": minor
"@starside-io/verso-viewer": minor
"@starside-io/verso-cli": patch
---

A slide design system. Every slide is now laid out on a fixed 1920x1080 canvas and scaled as a whole, so the viewer, speaker mode, the editor preview and all exports show the same picture.

- New look for all 36 layouts: larger type, one title position, equal tiles, and content that uses the height of the slide. Expect existing decks to look different.
- Type and spacing adapt to how much a slide holds, and slides that would overflow are shrunk to fit. `verso snapshot` reports the scale as `fitScale` and warns below 18px type.
- Themes can set fonts, heading weight, type scale and corner radius, and ship their own font files. Inter is bundled and embedded in exports.
- New built-in themes `verso-executive` and `verso-forest`. The other built-ins were retuned for contrast.
- `footer` in the manifest: page number, text, logo and section name. `source` on a slide prints a source line. `hide_footer` opts a slide out.
- Speaker mode shows the next slide as a thumbnail.
- Quotes, compare headers, timeline and roadmap labels, figures and agenda items take inline formatting.

Breaking for projects that style built-in markup: the stylesheet moved from `src/styles.css` to `dist/styles.css` (import `@starside-io/verso-layouts/styles.css` as before) and uses cascade layers, so plain project CSS now always wins. Sizes in `vw`, `vh` and `rem` no longer follow the canvas; use px or the tokens in docs/design-system.md. Class names inside several layouts changed (`verso-side-content` is now `verso-flow`, `has-zones` is gone). `cover`, `closing`, `quote`, `stats`, `big-number` and `title-only` are left aligned by default.

Fixes: images referenced relative to the project now load in PDF and PNG exports.
