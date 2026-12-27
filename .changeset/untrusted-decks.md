---
"@starside-io/verso-core": patch
"@starside-io/verso-runtime": minor
"@starside-io/verso-build": minor
"@starside-io/verso-viewer": minor
"@starside-io/verso-editor": patch
---

Security: a deck from an untrusted source can no longer run script, read local files or leave its slide. Update before opening decks you did not write.

- The sanitizer of `html` and `svg` blocks is rebuilt around the HTML content model and a CSS tokenizer. Badly nested markup could close the slide around it, and crafted CSS could reach the whole page.
- Fixed script injection through icon labels and names, card icons, `embed` addresses, path names and colors, theme and override colors, and the content type of remote images in HTML exports.
- `verso dev` and `verso edit` no longer answer requests from other websites, which could read local files and add slides.
- Exports only write inside the output folder and only embed image and font files. HTML exports keep the address of an embed instead of trying to inline it.
- Exported HTML, the viewer and the editor carry a Content Security Policy, and embeds are sandboxed. A custom component that prints an inline `<script>` no longer works in exports.
- `html` and `svg` blocks lose `position: fixed` and classes starting with `verso-` or `layout-`. A `{{variable}}` in a style value has to be a keyword, number or color.

The model, the policy and the limits are described in `docs/security.md`.
