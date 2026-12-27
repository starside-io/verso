export interface IssueCode {
  code: string
  severity: 'error' | 'warning'
  meaning: string
  fix: string
  /** The deck cannot be rendered at all while this issue is there. */
  stopsRender?: true
}

/**
 * Every code `verso validate` can report, from this package and from the
 * runtime. The tables in docs/commands/validate.md and in the AI skill are
 * generated from this list; a test compares it with the codes in the source.
 */
export const ISSUE_CODES: readonly IssueCode[] = [
  {
    code: 'manifest-missing',
    severity: 'error',
    meaning: 'There is no `deck.json` in the project directory.',
    fix: 'Run the command from the deck folder, pass `--dir`, or scaffold with `verso init`.',
    stopsRender: true,
  },
  {
    code: 'json-invalid',
    severity: 'error',
    meaning: 'Syntax error. The message gives the file, line and column.',
    fix: 'Fix the JSON. Usual causes: a trailing comma, an unescaped quote, a raw line break in a string.',
    stopsRender: true,
  },
  {
    code: 'manifest-schema',
    severity: 'error',
    meaning: '`deck.json` does not match its schema.',
    fix: 'Correct the field in `path`. `verso schema manifest` prints the schema.',
    stopsRender: true,
  },
  {
    code: 'slide-schema',
    severity: 'error',
    meaning: 'A slide file does not match its schema. Invalid charts are reported here too.',
    fix: 'Correct the field in `path`. `verso blocks <type>` lists the fields of a block.',
    stopsRender: true,
  },
  {
    code: 'theme-schema',
    severity: 'error',
    meaning: 'A file in `themes/` does not match the theme schema.',
    fix: 'Give the theme a `name` and the colors `primary`, `secondary` and `classic`.',
    stopsRender: true,
  },
  {
    code: 'config-load-failed',
    severity: 'error',
    meaning: '`verso.config.*` threw while loading, so custom layouts and blocks are unknown.',
    fix: 'Fix the error in the message. Layout checks run again once the file loads.',
    stopsRender: true,
  },
  {
    code: 'theme-not-found',
    severity: 'error',
    meaning: '`theme` names neither a built-in nor a project theme.',
    fix: 'Use a name from `verso themes`.',
    stopsRender: true,
  },
  {
    code: 'block-schema',
    severity: 'error',
    meaning:
      'A built-in block has a missing or mistyped field, for example `bullets` without `items`.',
    fix: 'Compare the block with `verso blocks <type>`.',
  },
  {
    code: 'slide-id-mismatch',
    severity: 'error',
    meaning: "The slide's `id` differs from its filename.",
    fix: 'Make them equal: `slides/<id>.json`.',
  },
  {
    code: 'slide-id-duplicate',
    severity: 'error',
    meaning: 'Two files share one slide id.',
    fix: 'Rename one of them, in the file and in `slide_order`.',
  },
  {
    code: 'missing-slide',
    severity: 'error',
    meaning: '`slide_order` lists a slide that does not exist.',
    fix: 'Create the file or remove the entry.',
  },
  {
    code: 'asset-missing',
    severity: 'error',
    meaning: 'A local `src` or `fallback_src` points to a file that does not exist.',
    fix: 'Put the file in `assets/` and reference it as `assets/<file>`.',
  },
  {
    code: 'asset-outside-project',
    severity: 'error',
    meaning: 'A local `src` or `fallback_src` leaves the project folder.',
    fix: 'Copy the file into `assets/`.',
  },
  {
    code: 'unknown-layout',
    severity: 'error',
    meaning: 'The layout is neither built in nor registered in `verso.config.*`.',
    fix: 'Pick a name from `verso layouts`. The hint lists the closest ones.',
  },
  {
    code: 'unknown-block-type',
    severity: 'error',
    meaning: 'The block type is neither built in nor registered in `verso.config.*`.',
    fix: 'Pick a type from `verso blocks`.',
  },
  {
    code: 'unknown-slot',
    severity: 'error',
    meaning: 'The layout has no slot with that name.',
    fix: 'Use the slot names from `verso layouts <name>`.',
    stopsRender: true,
  },
  {
    code: 'slot-too-few-blocks',
    severity: 'error',
    meaning: 'A slot has fewer blocks than the layout needs.',
    fix: 'Add blocks, or pick a layout that fits the content you have.',
    stopsRender: true,
  },
  {
    code: 'slot-too-many-blocks',
    severity: 'error',
    meaning: 'A slot has more blocks than the layout can show.',
    fix: 'Merge blocks, move some to another slot, or split the slide.',
    stopsRender: true,
  },
  {
    code: 'slot-wrong-block-type',
    severity: 'error',
    meaning: 'A slot holds a block type it does not accept.',
    fix: 'Use a type listed under `accepts`, or move the block to another slot.',
    stopsRender: true,
  },
  {
    code: 'content-too-few-blocks',
    severity: 'error',
    meaning: 'A flat `content` array has fewer blocks than the layout needs.',
    fix: 'Add blocks, or better, write the slide with `slots`.',
    stopsRender: true,
  },
  {
    code: 'content-uneven-blocks',
    severity: 'error',
    meaning: 'A flat `content` array cannot be split evenly into the columns.',
    fix: 'Write the slide with `slots`, which allow columns of different length.',
    stopsRender: true,
  },
  {
    code: 'content-missing-image',
    severity: 'error',
    meaning: 'The layout needs an `image` block and `content` has none.',
    fix: 'Add the image, or pick a layout without one.',
    stopsRender: true,
  },
  {
    code: 'content-missing-headings',
    severity: 'error',
    meaning: 'The layout splits `content` at headings and there are too few.',
    fix: 'Write the slide with `slots`, or add one heading per side.',
    stopsRender: true,
  },
  {
    code: 'orphan-slide',
    severity: 'warning',
    meaning: 'A slide file is not in `slide_order`, so it never appears.',
    fix: 'Add the id to `slide_order` or delete the file.',
  },
  {
    code: 'slide-order-duplicate',
    severity: 'warning',
    meaning: 'A slide is listed more than once in `slide_order`.',
    fix: 'Remove the extra entry.',
  },
  {
    code: 'unknown-path',
    severity: 'warning',
    meaning: '`path_include` or `path_exclude` names an undefined path.',
    fix: 'Correct the id or declare the path in `deck.json`.',
  },
  {
    code: 'content-not-rendered',
    severity: 'warning',
    meaning: 'Blocks are in the file but the layout does not show them.',
    fix: 'Move them into a slot or delete them.',
  },
  {
    code: 'slide-empty',
    severity: 'warning',
    meaning: 'There are no blocks, on a layout that needs them.',
    fix: 'Fill the slots, or switch to a title-led layout such as `section`.',
  },
  {
    code: 'sample-content',
    severity: 'warning',
    meaning: 'The slide still shows the sample blocks that `verso new slide` started it with.',
    fix: 'Replace every block with your own content.',
  },
  {
    code: 'unknown-icon',
    severity: 'warning',
    meaning: 'An icon name is not in the Phosphor set. A blank square is drawn.',
    fix: 'Use one of the names in the hint, or remove the icon.',
  },
  {
    code: 'source-missing',
    severity: 'warning',
    meaning:
      'The slide has a chart, table or driver tree, and neither the slide nor one of its charts has a `source`.',
    fix: 'Set `source` on the slide. Write "Illustrative data" when the numbers are invented.',
  },
  {
    code: 'driver-tree-mismatch',
    severity: 'warning',
    meaning:
      'The children of a `driver-tree` node with the operator `+` or `-` do not add up to its value, beyond what rounding explains.',
    fix: 'Correct the figures, or leave out `operator` when the children are not all of its parts.',
  },
  {
    code: 'table-total-mismatch',
    severity: 'warning',
    meaning:
      'A table with `total_row` has a last row called "Total", and an amount of money in it is not the sum of the rows above.',
    fix: 'Correct the figures, or name the row for what it is ("Average", "Net").',
  },
  {
    code: 'donut-not-whole',
    severity: 'warning',
    meaning: 'The slices of a `donut` in percent do not add up to 100.',
    fix: 'Add the missing slice. Use a `bar` chart when people could give several answers.',
  },
  {
    code: 'footer-missing',
    severity: 'warning',
    meaning: 'A deck of 6 or more slides has no `footer`, so there are no page numbers.',
    fix: 'Add `"footer": {}` to `deck.json`.',
  },
  {
    code: 'title-too-long',
    severity: 'warning',
    meaning: 'The title is over 90 characters.',
    fix: 'State the takeaway in one short sentence and move detail to the body.',
  },
  {
    code: 'bullets-too-many',
    severity: 'warning',
    meaning: 'More than 6 items in one `bullets` block.',
    fix: 'Group the points into columns, or split the slide.',
  },
  {
    code: 'bullet-too-long',
    severity: 'warning',
    meaning: 'A bullet is over 140 characters.',
    fix: 'Cut it to a fragment. Move the explanation to `notes`, unless the decision depends on it.',
  },
  {
    code: 'title-not-sentence',
    severity: 'warning',
    meaning:
      'The title is one or two words, such as "Risks". Covers, dividers, agendas and statement layouts are exempt.',
    fix: 'Write what the slide proves: "Three risks could delay the launch".',
  },
  {
    code: 'numbers-as-bullets',
    severity: 'warning',
    meaning:
      'More than half of a list of three or more bullets are figures with a label ("Rent: $1.42 against $0.78").',
    fix: 'Use a `chart`, a `table`, or the `stats` or `kpi-band` layout. Beside a chart, say what the numbers mean.',
  },
  {
    code: 'kicker-inconsistent',
    severity: 'warning',
    meaning:
      'More than 70% of the `header` texts are different, on 8 or more content slides, so the kicker does not track the parts of the deck.',
    fix: 'Name three to five parts. Use the same words on every slide of a part.',
  },
  {
    code: 'agenda-count-mismatch',
    severity: 'warning',
    meaning:
      'The title of an `agenda` slide promises a number of questions, topics or items ("Four questions for today") and the list has another number.',
    fix: 'Correct the number, or add or merge items.',
  },
  {
    code: 'layout-overused',
    severity: 'warning',
    meaning: 'One layout is on more than half of the slides (decks of 6 or more).',
    fix: 'Match each slide to the layout that fits its content shape.',
  },
  {
    code: 'layout-repeated',
    severity: 'warning',
    meaning: '3 or more slides in a row use the same layout, judged per path.',
    fix: 'Change the middle one.',
  },
]

export const RENDER_BLOCKERS: ReadonlySet<string> = new Set(
  ISSUE_CODES.filter((c) => c.stopsRender).map((c) => c.code),
)
