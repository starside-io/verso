# Commands

Install once with `npm install -g @starside-io/verso-cli` (Node 20 or later). Run commands from the deck folder, or pass `--dir`.

`init`, `new slide`, `layouts`, `blocks`, `themes`, `validate`, `schema`, `snapshot`, `migrate` and `build` take `--json`. The JSON goes to stdout and everything else to stderr. A command that fails exits non-zero and prints `{ "ok": false, "error": "..." }`, sometimes with more fields.

## JSON results

| Command | Result |
| --- | --- |
| `verso layouts --json` | `{ ok, layouts: [{ name, category, description, whenToUse, avoidWhen, slots: [{ name, description, accepts, min, max }] }] }` |
| `verso layouts <name> --json` | `{ ok, layout: { ..., example } }`, where `example` is a complete slide |
| `verso blocks --json` | `{ ok, commonFields, blocks: [{ type, category, whenToUse, fields: [{ name, type, required, default, description }] }] }` |
| `verso blocks <type> --json` | `{ ok, commonFields, block: { ..., examples } }` |
| `verso themes --json` | `{ ok, themes: [{ name, colors, typography, radius, source, active }], issues }` |
| `verso new slide ... --json` | `{ ok, slides: [{ id, layout, file }], warnings }` |
| `verso validate --json` | `{ ok, errors, warnings, issues: [{ severity, code, slideId, path, message, hint }] }` |
| `verso snapshot --json` | `{ sheets: [file], slides: [{ id, index, layout, file, overflowPx, overflowBlock, fillRatio, minFontPx, wordCount, fitScale, warnings }] }`, explained in [validation.md](validation.md#verso-snapshot---json). On failure `{ ok: false, error, issues, sheets, slides }` |
| `verso migrate --json` | `{ ok, dryRun, schemaVersion, migrated, skipped, slides: [{ id, layout, status, slots, reason, warnings }] }` |
| `verso build --json` | `{ ok, format, files: [{ pathId, file, bytes }], overflows, validation }` |

`verso edit` and `verso dev` are for people. They keep running until stopped, so start them in the background.

## Reference

<!-- insert: commands -->

## Markdown outlines

`verso new slide --from outline.md` turns an outline into slides:

| Markdown | Becomes |
| --- | --- |
| `# Heading` | A new slide with that title |
| `##`, `###` | `heading` |
| A list | `bullets` |
| A pipe table | `table` |
| A code fence | `code` |
| `> quote`, last line `-- Name` | `quote` with attribution |
| A paragraph | `text` |

Every imported slide uses the `content` layout. The import saves typing, it does not design: rewrite the titles as takeaways and move slides to layouts that fit them.
