<div align="center">

<img src="./verso.svg" alt="Verso logo" width="180" />

# Verso

*The other side of the same story.*

[![Early Access](https://img.shields.io/badge/status-early%20access-orange)](https://github.com/starside-io/verso)
[![npm](https://img.shields.io/npm/v/@starside-io/verso-cli?label=%40starside-io%2Fverso-cli)](https://www.npmjs.com/package/@starside-io/verso-cli)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![starside.io](https://img.shields.io/badge/by-starside.io-ff2d87)](https://starside.io)

> **Early access.** APIs and JSON schemas may shift before 1.0. Pin your CLI version in production.

</div>

---

## What it is

Verso decks are plain JSON. You write a manifest and one small file per slide, pick a layout and fill its named slots. Verso does the typography, spacing, colors and exports, and one deck can serve several audiences.

Three ways to author, all on the same files:

- **Let an AI agent write it.** The CLI describes its own layouts and blocks, checks the deck, and renders contact sheets the agent can look at. A ready-made [skill and Claude Code plugin](#working-with-ai-agents) teach the whole process.
- **`verso edit`**, a visual editor with live preview, a form per block, drag to reorder, and a JSON panel.
- **Your own editor.** Every file points at a JSON Schema, so you get autocomplete.

---

## Install

```bash
npm install -g @starside-io/verso-cli
```

Needs Node 20 or later. Exports use a headless Chromium that Puppeteer downloads on first install (about 170 MB).

```bash
verso init my-deck       # scaffold a project
cd my-deck
verso edit               # visual editor with live preview
verso build              # export to PDF
```

---

## A slide

```json
{
  "id": "churn-drivers",
  "header": "Why customers leave",
  "title": "Onboarding drives more churn than price and support combined",
  "layout": "one-third-right",
  "slots": {
    "left": [
      {
        "type": "chart",
        "kind": "bar",
        "categories": ["Onboarding", "Integrations", "Price", "Support"],
        "series": [{ "name": "Share of churned accounts", "values": [38, 21, 17, 12] }],
        "unit": "%",
        "highlight": { "category": "Onboarding" },
        "source": "Exit survey, 2025"
      }
    ],
    "right": [{ "type": "text", "text": "Fixing **the first 60 days** matters more than a discount." }]
  }
}
```

The manifest, `deck.json`, holds the title, the theme, the audience paths and the slide order:

```json
{
  "title": "Reducing churn",
  "theme": "verso-slate",
  "paths": {
    "board": { "label": "Board" },
    "product": { "label": "Product team" }
  },
  "slide_order": ["cover", "churn-drivers", "decision"]
}
```

---

## Commands

| Command | Description |
|---|---|
| `verso init [name]` | Scaffold a project from a template. |
| `verso edit`, `verso dev` | Visual editor, or just the live viewer. |
| `verso layouts [name]` | List the layouts, or show one with its slots and an example slide. |
| `verso blocks [type]` | List the content blocks, or show one with its fields and examples. |
| `verso themes` | List the themes with their colors. |
| `verso new slide <id> --layout <name>` | Add a slide that starts from the example of its layout. |
| `verso new slide --from outline.md` | Import a Markdown outline, one slide per `#` heading. |
| `verso new layout <name>`, `verso theme add <target>` | Add a custom layout or theme to the project. |
| `verso validate` | Find errors and design problems without rendering. |
| `verso snapshot` | Render contact sheets and measure overflow, fill and text size per slide. |
| `verso build` | Export PDF, self-contained HTML or PNG. |
| `verso migrate` | Convert older slides from positional `content` to named `slots`. |
| `verso schema [name]` | Print the JSON Schemas. |

Flags and JSON output are described in the [command reference](./docs/README.md#cli-reference).

---

## What you get

**[Layouts](./docs/layouts.md)** for openers, dividers, columns, comparisons, statistics, grids, processes, timelines, roadmaps, quotes and full-bleed pictures. Each one declares named slots, says when to use it, and ships an example.

**[Blocks](./docs/blocks.md)** for text, tables, charts (bars, columns, stacks, lines, areas, donuts, waterfalls and scatter plots, drawn as SVG in the theme colors), 2x2 matrices, Gantt plans, driver trees, images, code, embeds, cards, panels, callouts and icons. Text fields take inline formatting such as `**bold**` and Harvey balls (`:harvey-75:`). Sanitized `svg` and `html` blocks cover the rare custom diagram.

**[Themes](./docs/themes.md)** built from semantic color roles. Changing one field restyles the deck, and overrides cascade from theme to deck to slide to block.

**[Audience paths](./docs/path-branching.md).** Tag slides or single blocks with `path_include` and `path_exclude`, and present or export one version per audience from the same files.

**Checks.** `verso validate` reports broken references, misfilled slots, overlong text and repetitive layouts, each with a stable code and a fix. `verso snapshot` shows and measures the rendered result.

**Presenting.** Speaker view with notes and timer, a laser pointer, an automatic agenda, [transitions](./docs/features/transitions.md), [variables](./docs/features/variables.md) and a [watermark](./docs/features/watermark.md).

**Extensions.** Register your own layouts, blocks and themes in `verso.config.ts`, and add project CSS in `styles.css`.

---

## Working with AI agents

Every command an agent needs prints JSON and exits non-zero on failure. The loop is: write the slide titles as takeaways, choose layouts with `verso layouts --json`, write slides from their examples, `verso validate --json`, `verso snapshot --json`, look at the images, fix, export.

- `verso init` puts an `AGENTS.md` with these steps into every project.
- [`skills/verso-presentation`](./skills/verso-presentation/SKILL.md) is the full skill. Its reference files are generated from the code, and CI fails when they drift.
- [`plugin`](./plugin) adds two subagents for Claude Code, one that writes decks and one that reviews them. In Claude Code:

  ```
  /plugin marketplace add starside-io/verso
  /plugin install verso@verso
  ```

---

## Visual editor

`verso edit` starts the viewer and the editor side by side and opens your browser. Edits are written to the JSON files on disk, so you can switch between the editor, your IDE and an agent at any time.

- Slide list with sections, a live preview, and an inspector with a form for every block.
- Themes and transitions with previews, deck-wide find and replace, undo per slide, image upload by drag and drop.
- A Paths view that shows which audience sees which slide.
- Export to PDF, HTML and PNG, and buttons for presenting and the speaker view.

See [`verso edit`](./docs/commands/edit.md).

---

## How it works

Content and presentation stay apart. JSON holds content, structure, paths and style intent. HTML and CSS hold the renderer, themes and layouts. The renderer runs the same code in the browser and in exports.

| Package | Role |
|---|---|
| `packages/schema` | Zod schemas and the JSON Schemas derived from them |
| `packages/core` | Path filtering and the color cascade |
| `packages/runtime` | Rendering, blocks, the block catalog, validation |
| `packages/layouts` | Built-in layouts, the layout catalog, styles |
| `packages/themes` | Built-in themes |
| `packages/build` | PDF, HTML, PNG and snapshots through headless Chromium |
| `apps/viewer`, `apps/editor` | The dev viewer and the visual editor |
| `tools/cli` | The `verso` command |
| `skills`, `plugin` | The AI skill and the Claude Code plugin |

```bash
pnpm install
pnpm build
pnpm test
```

After changing a layout, a block, a command or a validation rule, run `pnpm --filter @starside-io/verso-layouts generate` and `pnpm skill:generate` to refresh the docs and the skill. The tests fail if you forget. See [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## Why not PowerPoint

| Problem with PPTX | In Verso |
|---|---|
| Binary format | Plain JSON that people, scripts and models can read, write and diff |
| One deck per audience | Paths in one deck |
| Theme changes touch every slide | The theme is one field |
| Layout intent has to be guessed | The layout is named and its slots are declared |
| Errors show up in the meeting | Checks for overflow, empty slides, missing files and unreadable text |

---

## Roadmap

- A diff view that shows what changes between paths
- Annotations stored apart from the content
- An AI panel in the editor
- Publishing an HTML export in one step
