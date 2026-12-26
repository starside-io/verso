# @starside-io/verso-cli

[![Early Access](https://img.shields.io/badge/status-early%20access-orange)](https://github.com/starside-io/verso)
[![npm](https://img.shields.io/npm/v/@starside-io/verso-cli)](https://www.npmjs.com/package/@starside-io/verso-cli)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue)](../../LICENSE)

The Verso command-line tool. Scaffold decks, run the visual editor, and export to PDF, HTML, or PNG.

## Install

```
npm install -g @starside-io/verso-cli
```

## Quickstart

```bash
verso init my-deck --template minimal
cd my-deck
verso edit                        # visual editor + live preview
verso build --format pdf          # export to PDF
verso build --format html         # single self-contained HTML file
```

## Commands

| Command | Description |
|---|---|
| `verso init [name]` | Scaffold a new project. Templates: `blank`, `minimal`, `branded`, `inline-theme`, `layouts-gallery`, `multi-path`, `extended`. |
| `verso dev` | Start the slide viewer with live JSON reload. |
| `verso edit` | Launch the full visual editor (viewer + editor UI + browser). |
| `verso layouts [name]` | List the layouts, or describe one with slots and an example. `--category`, `--all`, `--json`. |
| `verso blocks [type]` | List the content blocks, or describe one with fields and examples. `--json`. |
| `verso themes` | List built-in and project themes. `--json`. |
| `verso new slide [id]` | Add a slide from the example of its layout (`-l <name>`). Use `-f/--from outline.md` to import from a Markdown outline. |
| `verso new layout <name>` | Scaffold a custom layout and register it in `verso.config.ts`. |
| `verso theme add <name>` | Add a built-in or local theme. |
| `verso validate` | Check the deck for errors and design problems. `--strict`, `--json`. |
| `verso schema [name]` | Print the JSON Schema for `manifest`, `slide` or `theme`. `-o <file>`. |
| `verso snapshot` | Render contact sheets and per-slide measurements. `-p <pathId>`, `-s <ids>`, `-c <cols>`, `--json`. |
| `verso migrate` | Convert positional `content` slides to named `slots`. `--dry-run`, `--json`. |
| `verso build` | Validate, then export paths as PDF, self-contained HTML or PNG. `--no-validate`, `--json`, `-f pdf\|html\|png`, `-p <pathId>`, `-s 16:9\|4:3\|letter\|a4`. |

## Docs

Full documentation: [github.com/starside-io/verso](https://github.com/starside-io/verso)

Part of the [Verso](https://github.com/starside-io/verso) monorepo. Apache 2.0.
