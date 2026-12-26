---
"@starside-io/verso-cli": minor
"@starside-io/verso-build": minor
"@starside-io/verso-schema": minor
---

Commands for checking a deck, made for scripts and AI agents as much as for people. All take `--json` and exit non-zero on failure.

- `verso validate`: JSON syntax errors with line and column, readable schema errors, missing slides and assets, unknown themes, layouts, blocks and paths, plus warnings about overlong text and repetitive layouts.
- `verso schema`: prints the JSON Schema for manifests, slides and themes. `verso init` and `verso new slide` now reference local copies through `$schema`, which the schemas keep when files are rewritten.
- `verso snapshot`: renders contact sheets and measures overflow, fill, font size and word count per slide.
- `verso build`: validates first (skip with `--no-validate`), and PNG export launches the browser once for the whole deck.

Fixes: exports now load `verso.config.ts` files that import local TypeScript modules, and icons render in exports even when the icon package is not hoisted.
