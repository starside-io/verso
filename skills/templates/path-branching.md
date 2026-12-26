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

`full` always exists, even when it is not declared, and shows everything that has no `path_include`. Declare it if you want it in the path picker and in the default export.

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

## Rules

- Each path must tell a complete story. Read the titles of every path in order, not only those of the whole deck.
- Prefer whole slides over blocks. A slide that loses blocks on one path can end up half empty.
- Check slot minimums per path: a required slot whose only block is filtered out leaves a hole.
- Snapshot every path: `verso snapshot --path board --json`, then the next one.
- Layout repetition is judged per path, because that is the sequence an audience sees.

`verso build` exports every declared path, `verso build --path board` only one. In the browser, `?path=board` opens a path and no parameter shows a picker.
