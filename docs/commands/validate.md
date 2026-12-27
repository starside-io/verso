# `verso validate`

Checks a deck without rendering it. Run it after every edit: it finds what would break the render, and flags slides that are likely to read badly.

## Synopsis

```
verso validate [options]
```

## Options

| Flag | Description |
|------|-------------|
| `-d, --dir <path>` | Project directory. Default: current working directory. |
| `--strict` | Fail on warnings too. |
| `--json` | Print the report as JSON on stdout. |

Exit code: `0` when the deck passes, `1` when it has errors (or warnings, with `--strict`).

## JSON output

```json
{
  "ok": false,
  "errors": 1,
  "warnings": 1,
  "issues": [
    {
      "severity": "error",
      "code": "asset-missing",
      "slideId": "team",
      "path": "content[0].src",
      "message": "image block points to \"assets/team.png\", which does not exist in the project.",
      "hint": "Put the file in assets/ and reference it as \"assets/<file>\"."
    },
    {
      "severity": "warning",
      "code": "bullets-too-many",
      "slideId": "roadmap",
      "path": "content[1].items",
      "message": "Bullet list has 9 items (aim for 6 or fewer).",
      "hint": "Split the slide or group the points into columns or cards."
    }
  ]
}
```

| Field | Meaning |
|-------|---------|
| `severity` | `error` or `warning`. |
| `code` | Stable identifier, listed below. Match on this rather than on `message`. |
| `slideId` | The slide concerned. Absent for deck-level issues. |
| `path` | Where in the file, as a JSON path (`content[0].items[2]`, `slots.left[0].text`). For unreadable files, the file name. |
| `message`, `hint` | What is wrong, and how to fix it (optional). |

A missing project is reported the same way (`manifest-missing`), so the output always has this shape.

## Errors

<!-- generated:errors:start -->

| Code | Meaning | Fix |
| --- | --- | --- |
| `manifest-missing` | There is no `deck.json` in the project directory. | Run the command from the deck folder, pass `--dir`, or scaffold with `verso init`. |
| `json-invalid` | Syntax error. The message gives the file, line and column. | Fix the JSON. Usual causes: a trailing comma, an unescaped quote, a raw line break in a string. |
| `manifest-schema` | `deck.json` does not match its schema. | Correct the field in `path`. `verso schema manifest` prints the schema. |
| `slide-schema` | A slide file does not match its schema. Invalid charts are reported here too. | Correct the field in `path`. `verso blocks <type>` lists the fields of a block. |
| `theme-schema` | A file in `themes/` does not match the theme schema. | Give the theme a `name` and the colors `primary`, `secondary` and `classic`. |
| `config-load-failed` | `verso.config.*` threw while loading, so custom layouts and blocks are unknown. | Fix the error in the message. Layout checks run again once the file loads. |
| `theme-not-found` | `theme` names neither a built-in nor a project theme. | Use a name from `verso themes`. |
| `block-schema` | A built-in block has a missing or mistyped field, for example `bullets` without `items`. | Compare the block with `verso blocks <type>`. |
| `slide-id-mismatch` | The slide's `id` differs from its filename. | Make them equal: `slides/<id>.json`. |
| `slide-id-duplicate` | Two files share one slide id. | Rename one of them, in the file and in `slide_order`. |
| `missing-slide` | `slide_order` lists a slide that does not exist. | Create the file or remove the entry. |
| `asset-missing` | A local `src` or `fallback_src` points to a file that does not exist. | Put the file in `assets/` and reference it as `assets/<file>`. |
| `asset-outside-project` | A local `src` or `fallback_src` leaves the project folder. | Copy the file into `assets/`. |
| `unknown-layout` | The layout is neither built in nor registered in `verso.config.*`. | Pick a name from `verso layouts`. The hint lists the closest ones. |
| `unknown-block-type` | The block type is neither built in nor registered in `verso.config.*`. | Pick a type from `verso blocks`. |
| `unknown-slot` | The layout has no slot with that name. | Use the slot names from `verso layouts <name>`. |
| `slot-too-few-blocks` | A slot has fewer blocks than the layout needs. | Add blocks, or pick a layout that fits the content you have. |
| `slot-too-many-blocks` | A slot has more blocks than the layout can show. | Merge blocks, move some to another slot, or split the slide. |
| `slot-wrong-block-type` | A slot holds a block type it does not accept. | Use a type listed under `accepts`, or move the block to another slot. |
| `content-too-few-blocks` | A flat `content` array has fewer blocks than the layout needs. | Add blocks, or better, write the slide with `slots`. |
| `content-uneven-blocks` | A flat `content` array cannot be split evenly into the columns. | Write the slide with `slots`, which allow columns of different length. |
| `content-missing-image` | The layout needs an `image` block and `content` has none. | Add the image, or pick a layout without one. |
| `content-missing-headings` | The layout splits `content` at headings and there are too few. | Write the slide with `slots`, or add one heading per side. |

<!-- generated:errors:end -->

## Warnings

<!-- generated:warnings:start -->

| Code | Meaning | Fix |
| --- | --- | --- |
| `orphan-slide` | A slide file is not in `slide_order`, so it never appears. | Add the id to `slide_order` or delete the file. |
| `slide-order-duplicate` | A slide is listed more than once in `slide_order`. | Remove the extra entry. |
| `unknown-path` | `path_include` or `path_exclude` names an undefined path. | Correct the id or declare the path in `deck.json`. |
| `content-not-rendered` | Blocks are in the file but the layout does not show them. | Move them into a slot or delete them. |
| `slide-empty` | There are no blocks, on a layout that needs them. | Fill the slots, or switch to a title-led layout such as `section`. |
| `sample-content` | The slide still shows the sample blocks that `verso new slide` started it with. | Replace every block with your own content. |
| `unknown-icon` | An icon name is not in the Phosphor set. A blank square is drawn. | Use one of the names in the hint, or remove the icon. |
| `source-missing` | The slide has a chart, table or driver tree, and neither the slide nor one of its charts has a `source`. | Set `source` on the slide. Write "Illustrative data" when the numbers are invented. |
| `driver-tree-mismatch` | The children of a `driver-tree` node with the operator `+` or `-` do not add up to its value, beyond what rounding explains. | Correct the figures, or leave out `operator` when the children are not all of its parts. |
| `table-total-mismatch` | A table with `total_row` has a last row called "Total", and an amount of money in it is not the sum of the rows above. | Correct the figures, or name the row for what it is ("Average", "Net"). |
| `donut-not-whole` | The slices of a `donut` in percent do not add up to 100. | Add the missing slice. Use a `bar` chart when people could give several answers. |
| `footer-missing` | A deck of 6 or more slides has no `footer`, so there are no page numbers. | Add `"footer": {}` to `deck.json`. |
| `title-too-long` | The title is over 90 characters. | State the takeaway in one short sentence and move detail to the body. |
| `bullets-too-many` | More than 6 items in one `bullets` block. | Group the points into columns, or split the slide. |
| `bullet-too-long` | A bullet is over 140 characters. | Cut it to a fragment. Move the explanation to `notes`, unless the decision depends on it. |
| `title-not-sentence` | The title is one or two words, such as "Risks". Covers, dividers, agendas and statement layouts are exempt. | Write what the slide proves: "Three risks could delay the launch". |
| `numbers-as-bullets` | More than half of a list of three or more bullets are figures with a label ("Rent: $1.42 against $0.78"). | Use a `chart`, a `table`, or the `stats` or `kpi-band` layout. Beside a chart, say what the numbers mean. |
| `kicker-inconsistent` | More than 70% of the `header` texts are different, on 8 or more content slides, so the kicker does not track the parts of the deck. | Name three to five parts. Use the same words on every slide of a part. |
| `agenda-count-mismatch` | The title of an `agenda` slide promises a number of questions, topics or items ("Four questions for today") and the list has another number. | Correct the number, or add or merge items. |
| `layout-overused` | One layout is on more than half of the slides (decks of 6 or more). | Match each slide to the layout that fits its content shape. |
| `layout-repeated` | 3 or more slides in a row use the same layout, judged per path. | Change the middle one. |

<!-- generated:warnings:end -->

## For AI agents

1. Edit the deck.
2. Run `verso validate --json` and fix every error. Use `slideId` to find the file (`slides/<slideId>.json`) and `path` to find the field.
3. Treat warnings as design feedback: fix them, or have a reason not to.
4. Run [`verso snapshot --json`](./snapshot.md) to see the result.
