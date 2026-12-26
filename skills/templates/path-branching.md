# Path branching

One deck can serve several audiences. Each path is a named filter over the same slides, and exports produce one file per path. Use it only when there are several audiences. With one, leave a single path in `deck.json`.

## Declare the paths

```json
{
  "title": "Network redesign",
  "paths": {
    "board": { "label": "Board", "color": "#1A3C6E" },
    "operations": { "label": "Operations team", "color": "#3F8E7C" }
  },
  "slide_order": ["cover", "decision", "site-detail", "closing"]
}
```

`full` always exists, even when it is not declared, and shows everything that has no `path_include`. It is a working view, not an audience: slides with a `path_include` are missing from it, so it tells no complete story. When the audiences are declared, leave `full` undeclared and never hand it out. `verso build` then exports the declared paths only. Declare `full` in `paths` only if somebody really wants the common slides as a deck, and note that `verso snapshot` without `--path` prefers it.

## Filter slides and blocks

`path_include` limits a slide or block to the listed paths. `path_exclude` hides it from the listed paths and wins over `path_include`. With neither, it shows everywhere.

```json
{
  "id": "site-detail",
  "title": "Lyon and Turin close first because their leases end in 2027",
  "layout": "two-col",
  "path_include": ["operations"],
  "slots": {
    "left": [{ "type": "text", "text": "Both leases end in **June 2027**." }],
    "right": [
      { "type": "text", "text": "Equipment moves to the three remaining hubs." },
      { "type": "callout", "tone": "warn", "text": "Notice period: 12 months.", "path_exclude": ["board"] }
    ]
  }
}
```

A cover needs one text block per audience, not one cover per audience:

```json
{
  "id": "cover",
  "title": "Three hubs instead of seven",
  "layout": "cover",
  "slots": {
    "body": [
      { "type": "text", "text": "Board meeting, 12 March 2026", "path_include": ["board"] },
      { "type": "text", "text": "Operations briefing, 14 March 2026", "path_include": ["operations"] }
    ]
  }
}
```

The same works for `closing`, and for the last text of a slide where only the conclusion differs.

## Rules

- Each path must tell a complete story. Read the titles of every path in order, not only those of the whole deck.
- Compare the paths before you deliver: list the risks, failed tests, conditions, amounts and dates each one shows. A material risk that one audience sees must not be missing for another.
- Prefer whole slides over blocks. A slide that loses blocks on one path can end up half empty.
- Check slot minimums per path: a required slot whose only block is filtered out leaves a hole.
- Snapshot every path: `verso snapshot --path board --json`, then the next one.
- Layout repetition is judged per path, because that is the sequence an audience sees.

`verso build` writes one file per declared path, `dist/board.pdf` and `dist/operations.pdf`. `--format html` does the same with one self-contained `.html` file per path. `verso build --path board` exports one. In the browser, `?path=board` opens a path and no parameter shows a picker.
