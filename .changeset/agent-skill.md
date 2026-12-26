---
"@starside-io/verso-cli": minor
"@starside-io/verso-runtime": minor
"@starside-io/verso-build": minor
"@starside-io/verso-viewer": patch
---

Verso describes itself to authors, human or AI.

- `verso layouts [name]`, `verso blocks [type]` and `verso themes`: what is available, when to use it, and complete examples, including what a project adds in `verso.config.ts`.
- `verso migrate`: converts slides from positional `content` to named `slots`, and warns where audience paths change the result.
- `verso new slide --layout <name>` and the editor's "+ Slide" start from the example of the layout, so the new slide is valid for every layout.
- `verso init` adds an `AGENTS.md`, has a `blank` template, and honours `--with-config`.
- `init`, `new slide` and the new commands take `--json`.
- The runtime exports `blockCatalog`, metadata for every built-in block with fields derived from the schemas, and `scaffoldSlide`.

Fixes: `verso build --no-validate` exports decks whose slides do not fit their layouts, `verso snapshot --json` lists those problems in `issues`, `verso --version` prints the installed version.
