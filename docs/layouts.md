# Layouts

A **layout** receives a `slide` and a `LayoutContext` and returns the slide's inner HTML. The built-ins below are grouped by purpose. You can also write your own in `verso.config.ts` (or scaffolded with `verso new layout`).

Every built-in layout describes itself: what it looks like, when to use it, and which **slots** it has. The tables below, the editor's Layout menu, the `layouts-gallery` example and the machine-readable `@starside-io/verso-layouts/catalog.json` are all generated from that description.

The example of a layout is a finished slide, and `verso new slide` copies it. Its pictures are SVG drawings that live in `examples/layouts-gallery/assets/`, so in your project the copy shows a neutral placeholder instead. Put your own file into `assets/`: a photo, or a drawing you write yourself as an `.svg` file, which works in every export.

## Filling a layout: slots

A slot is a named place on the slide. Put blocks where you want them with `slots`:

```json
{
  "id": "options",
  "title": "Three hubs beat seven on cost and speed",
  "layout": "two-col",
  "slots": {
    "left": [
      { "type": "heading", "level": 3, "text": "What we found" },
      { "type": "text", "text": "Utilisation is 58% on average." }
    ],
    "right": [{ "type": "callout", "tone": "info", "text": "Footprint first, process second." }]
  }
}
```

Each layout lists its slots in the tables below, with how many blocks and which block types they take. Blocks in a slot keep their own `path_include` / `path_exclude`, so one slide can show different blocks per audience.

### The flat `content` form

Slides can also use a flat `content` array. The layout then assigns blocks to slots by position: `two-col` puts the first half left and the second half right, image layouts take the first `image` block, `compare` starts a new side at each heading. Existing decks keep working unchanged.

Prefer `slots` for new slides. Moving a block never changes where its neighbours land, and mistakes are reported by slot name. If a slide has both, `slots` wins and `content` is not shown.

`migrateSlideToSlots(slide, layout)` from `@starside-io/verso-layouts` converts one form to the other. One caveat: if blocks in the middle of `content` are gated by `path_include` / `path_exclude`, check each path after converting, because the positional split used to run on the blocks left after filtering.

### Block addresses

Every rendered block carries its address in `data-block-path`, which the editor uses for selection and validation uses to point at a problem:

| Address | Block |
|---------|-------|
| `2` | Third block of `content`. |
| `2.0` | First child of that block (inside a `card` or `panel`). |
| `left:0` | First block of `slots.left`. |
| `left:0.1` | Second child of that block. |

In code an address is an array whose first element may be a slot name: `[2, 0]` or `['left', 0, 1]`. Use `formatBlockPath` and `parseBlockPath` from `@starside-io/verso-runtime` to convert.

Slot addresses count blocks as they appear in the JSON. `content` addresses count the blocks left after path filtering.

## Built-in layouts

<!-- generated:layouts:start -->

### Core

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `content` | Title at the top left, then one full-width column of blocks stacked in order. | One line of argument that reads top to bottom: a few bullets, a paragraph with a callout, a code sample.<br>Avoid when: The material has parallel parts. Use two-col, compare, quad or icon-grid so the structure is visible. | `body` (1 or more): Blocks stacked top to bottom across the full width. Two to four blocks read best. |
| `two-col` | Title above two equal columns of free-form blocks, each headed by a ruled column title. | Two related bodies of content with equal weight, such as findings and implications, or text beside a table.<br>Avoid when: The two sides are alternatives being judged against each other. Use compare, which labels and frames each side. | `left` (1 or more): Left column, read first. Open with a short heading.<br>`right` (1 or more): Right column. Match the block pattern of the left. |
| `three-col` | Title above three equal columns of free-form blocks, side by side. | Exactly three parallel items that each need more than a line, such as workstreams, options or customer segments.<br>Avoid when: The items are sequential. Use process or timeline to show the order. | `left` (1 or more): First column: a short heading, then its text or bullets.<br>`center` (1 or more): Second column, same block pattern as the first.<br>`right` (1 or more): Third column, same block pattern as the first. |
| `image-left` | Title above two equal halves: a picture on the left, blocks on the right. | The picture is the evidence and the text explains it, so the eye should land on the image first.<br>Avoid when: The image is only decoration. Use content or icon-grid instead. | `image` (exactly 1, `image` only): The picture filling the left half. Use a landscape or square crop.<br>`body` (optional): Supporting blocks in the right half, starting level with the top of the image. Up to four bullets. |
| `image-right` | Title above two equal halves: blocks on the left, a picture on the right. | The argument comes first and the picture backs it up, or to alternate sides with image-left across a run of slides.<br>Avoid when: The picture needs a long caption next to it. Use picture-with-caption. | `image` (exactly 1, `image` only): The picture filling the right half. Use a landscape or square crop.<br>`body` (optional): Supporting blocks in the left half, starting level with the top of the image. Up to four bullets. |
| `hero` | Oversized title centred on the slide with a short supporting body under it, no image. | The one claim the audience should remember, stated in the middle of the deck with a line of support.<br>Avoid when: It is the opening slide or a divider. Use cover, section or chapter. | `body` (optional): One or two short text blocks under the title. |
| `full-image` | Picture covers the whole slide; the title and body sit on a solid panel in one corner, bottom left by default. | A photo or screenshot sets the scene and still needs a sentence or two of explanation on top.<br>Avoid when: The title should dominate the picture. Use picture-fill, which sets it at display size. | `image` (exactly 1, `image` only): Background picture, cropped to fill 16:9. Its caption is not shown.<br>`body` (optional): One or two short blocks under the title. |

### Openers / closers

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `cover` | Filled opening slide: large title on the left, a kicker above, a byline under a short accent rule. A quiet band down the right edge, or a picture if you give one. The fill is the primary color on light themes and the surface color on dark ones. Cover art with a background of its own should use the same. | First slide of the deck: what this is, for whom, and when.<br>Avoid when: You are opening a part inside the deck. Use section or chapter. | `body` (optional): Byline: audience, date or presenter, in one or two text blocks.<br>`image` (up to 1, optional, `image` only): Optional photo down the right third, edge to edge. Portrait format crops best. |
| `section` | Divider with a band of brand color down the left edge, a large title and one framing line. | Marking the start of each part in a deck with several short parts, so the pause stays light.<br>Avoid when: The deck has only two or three major parts that deserve a full stop. Use chapter. | `body` (optional): One sentence saying what this part answers. An accent rule is drawn above it. |
| `chapter` | Filled chapter page: numbered kicker, oversized title on the left and an intro paragraph beside it. The fill is the primary color on light themes and the surface color on dark ones. | Separating two to four major parts of a long deck, where each part opens with its own summary.<br>Avoid when: Dividers come every few slides. Use section, which is lighter. | `body` (optional): Intro paragraph of two or three sentences that previews the chapter. |
| `closing` | Filled end slide that mirrors the cover: kicker, large closing line on the left, contact details under a rule, a quiet band down the right edge. The fill is the primary color on light themes and the surface color on dark ones. | Last slide: thanks, an invitation to discuss, or a single call to action.<br>Avoid when: You need to list several next steps. Use content or process, then close. | `body` (optional): Contact details or one follow-up line. |
| `author` | Portrait on the left; role, name and a short biography on the right. | Introducing one speaker, expert or point of contact.<br>Avoid when: You are introducing a team. Use icon-grid or three-col with one card per person. | `portrait` (up to 1, optional, `image` only): Portrait photo. A neutral placeholder is drawn when left out.<br>`body` (optional): Biography and contact lines under the name. The slide title is the name, the header the role. |
| `title-only` | A single large title, and optionally a kicker, left aligned at mid height on an otherwise empty slide. | A deliberate pause: a question put to the room, or a one-line statement you talk over.<br>Avoid when: You have any supporting content. This layout shows no blocks; use hero. | None. |

### Structured

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `agenda` | Numbered list of topics that reflows into two or three columns as it grows. Set the slide field `agenda_current` (a position from 1, or the id of a section) to emphasize one topic and dim the rest. | Table of contents near the start. Leave the slot out and it builds itself from section markers or slide titles. Repeat it between chapters with `agenda_current` as a tracker.<br>Avoid when: The list is an argument, not a running order. Use content. | `items` (optional, `bullets` or `heading` only): One bullets block with an item per topic, or one heading per topic. Leave empty to generate from the deck outline. |
| `executive-summary` | A governing statement in large type, numbered findings below it with a bold lead and a supporting line each, and an optional panel on the right for the ask. | The slide after the cover of a board deck: the answer in one sentence, the three or four findings that carry it, and what you ask for.<br>Avoid when: The summary is three or four figures (use kpi-band), or the points are a plain list without an answer above them (use content). | `statement` (exactly 1, `text` only): One text block: the whole answer in one or two sentences. It adds the how and the how much to the title and does not repeat it.<br>`findings` (3 to 4, `card` only): Three or four cards in the order of the argument: the finding as header, one supporting line with its figure as text. Numbers are added.<br>`ask` (up to 1, optional, `card` or `callout` or `panel` only): One card or callout for the panel on the right: the "so what", or the decision asked for. Without it the findings take the full width. |
| `compare` | Two equal panels side by side, each with a header strip naming the option; the left strip is neutral, the right one carries the brand color. | Judging two alternatives on the same points: before and after, option A and B, us and them.<br>Avoid when: The two sides are not alternatives. Use two-col. | `left` (1 or more): First option, usually the baseline. Start with a heading (it becomes the header strip), then the points. A level 1 heading holding a number ("11 days") is set as a poster-size figure.<br>`right` (1 or more): Second option, usually the recommended one. Same structure and same order of points, and a figure when the other side has one. |
| `stats` | A row of equal tiles, each with one large figure and a short label underneath. | Two to four headline numbers are the whole message of the slide.<br>Avoid when: The numbers need explanation below them. Use kpi-band. For a single number use big-number. | `cells` (1 or more): For each figure, a heading with the number followed by a text label; every heading starts a new cell. Alternatively one card per figure. |
| `big-number` | One figure in poster-size type on the left, with a line or two of context beside it. | A single number carries the point and deserves the whole slide.<br>Avoid when: There are two or more figures. Use stats or kpi-band. | `number` (exactly 1, `heading` only): A heading whose text is the figure with its unit, for example "$4.2M" or "37%".<br>`body` (optional): What the number measures, the comparison that makes it meaningful, and the source. |
| `quote` | A pull quote filling the slide, larger the shorter it is, left aligned at mid height with its attribution below. With a title, the title takes its usual place and the quote the space under it. | A customer, employee or expert says it better than your own claim would.<br>Avoid when: The quote is one of several pieces of evidence. Put a quote block inside another layout. | `quote` (exactly 1, `quote` only): The quote with its attribution (name and role). One or two sentences.<br>`body` (optional): A line of context under the quote. |
| `timeline` | Horizontal line over the full width with a dot per milestone, and under each dot its date and detail in equal columns. From six milestones on they hang above and below the line in turn. | Dated milestones in order, past or future, with one line of text each.<br>Avoid when: A phase holds a list, a gate or a budget (use roadmap), or the steps have no dates (use process). | `steps` (1 or more): For each milestone, a heading (the date or name) followed by a short text. Every heading starts a new milestone; three to six fit. |
| `roadmap` | Arrow headers running left to right, labelled Q1, Q2, Q3 and so on, over equally tall lanes of deliverables. | A plan by quarter or phase where every period contains several deliverables.<br>Avoid when: Every period holds a single event. Use timeline. | `columns` (2 or more): One block per quarter in order, normally a card with a theme heading and a bullets list. For other period names, put a heading (the label) before the blocks of each period. Three to five fit. |
| `q-and-a` | The question in large type in a filled band, its answer below it on the page, each led by a large Q or A. | Tackling one objection or frequent question head-on.<br>Avoid when: You have a list of questions. Use two-col, or one slide per question. | `question` (exactly 1): The question in one sentence, as a text block.<br>`answer` (1 or more): The direct answer in one to three sentences.<br>`support` (optional): Evidence below the answer, such as bullets or a callout. |

### Asymmetric splits

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `one-third-left` | Title above a narrow left column and a right column twice as wide. | A short framing point, definition or key figure on the left sets up the detailed content on the right.<br>Avoid when: Both sides carry the same amount of content. Use two-col. | `left` (1 or more): Narrow column (one third): a heading and a sentence, or a figure: a level 1 heading holding a number ("$15M") is set at poster size.<br>`right` (1 or more): Wide column (two thirds): the main content. |
| `one-third-right` | Title above a wide left column and a narrow right column half its width. | The main content comes first and the side column adds a takeaway, a caveat or a source note.<br>Avoid when: The side note is essential to understand the main content. Use one-third-left so it is read first. | `left` (1 or more): Wide column (two thirds): the main content.<br>`right` (1 or more): Narrow column (one third): a takeaway, risk or note. A level 1 heading holding a number ("$15M") is set at poster size. |
| `split-vertical` | Two full-width rows of equal height, one above the other, each labelled by its heading on the left. | Two parallel ideas whose content is wide, such as long bullets, or a cause above its effect.<br>Avoid when: The content is narrow enough to sit side by side. Use two-col or compare. | `top` (1 or more): Upper panel: a heading and one or two blocks.<br>`bottom` (1 or more): Lower panel, same structure as the upper one. |

### Grids

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `quad` | Four equal cells in a two by two grid parted by a cross of hairlines, each with its icon or number beside the text. | Exactly four items of equal importance, such as principles, segments or themes.<br>Avoid when: One item matters more than the others (use bento, which enlarges the first tile), or the items are risks (use a table in content, with value at stake, trigger, response and owner). | `cells` (exactly 4): Exactly four blocks, filled left to right then top to bottom. Use a card with a header for each, and an icon unless the cell should show its number. |
| `swot` | Two by two grid with fixed labels: strengths and weaknesses on top, opportunities and threats below. | A SWOT analysis of a company, product or option.<br>Avoid when: The four boxes mean something else. Use quad, which has no built-in labels. | `strengths` (1 or more): Internal advantages. One bullets block, two to four items.<br>`weaknesses` (1 or more): Internal gaps. One bullets block, two to four items.<br>`opportunities` (1 or more): External openings. One bullets block, two to four items.<br>`threats` (1 or more): External risks. One bullets block, two to four items. |
| `icon-grid` | Even grid of small tiles, each led by an icon; columns adapt to the number of tiles. | Three to eight short, parallel items such as capabilities, features or team members.<br>Avoid when: Each item needs a paragraph. Use quad for four or three-col for three. | `cells` (3 or more): One card per item with an icon, a short header and a single sentence. Six fill the slide well. |
| `kpi-band` | Row of metric cards across the top with explanatory content filling the space below. With no more than a sentence below, the figures grow and take the middle of the slide. | A performance review where the figures need a short reading of what moved them.<br>Avoid when: The numbers speak for themselves. Use stats. | `kpis` (1 or more): Three to five cards, each with the metric name as header, a level 1 heading for the value and a text for the change.<br>`body` (optional): What drove the numbers: a heading and a bullets block, a chart, or a single sentence. |
| `bento` | Magazine-style grid: one large lead tile with smaller tiles arranged around it. | One headline item plus two to four supporting ones, where the hierarchy should be obvious.<br>Avoid when: All items weigh the same. Use quad or icon-grid. | `hero` (exactly 1): The lead tile, about twice the size of the others. One card with the main message; a heading holding a number is set as a large figure.<br>`cells` (2 or more): Smaller supporting tiles, one card each with a header and a sentence. Two to four. |

### Image-driven

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `picture-fill` | Picture covers the whole slide with a display-size title over a gradient at the bottom. | An emotional opener or a big statement, where a photograph and a few words do the work.<br>Avoid when: There are several sentences to read. Use full-image, whose title leaves room for them. | `image` (exactly 1, `image` only): Background picture, cropped to fill 16:9. Its caption is not shown.<br>`body` (optional): One short sentence under the title. |
| `picture-with-caption` | Large picture on the left (about 60%) with a caption column in prominent type on the right. | A product shot, map or screenshot that the audience studies while reading a paragraph about it.<br>Avoid when: The text is a bullet list of equal weight to the picture. Use image-left. | `image` (exactly 1, `image` only): The picture to study. Landscape, around 4:3.<br>`caption` (1 or more): A heading and one paragraph telling the reader what to notice. |

### Flow

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `process` | Tiles from left to right, each opened by a step number with an arrow to the next, then the action and its detail. | A sequence where each step leads to the next and the order matters more than the dates.<br>Avoid when: Steps are tied to dates (use timeline), or the items have no order (use icon-grid). | `steps` (2 or more): One block per step in order, normally a card with the action as header and a sentence below. Numbers are added. Three to five fit. |

### Special

| Layout | Looks like | Use it for | Slots |
|--------|------------|------------|-------|
| `title-band` | Colored band across the top edge holding the title, with a single column of blocks beneath it. | A content slide that should stand out in the run, such as a key recommendation or a summary.<br>Avoid when: Every slide would get one. Use content as the default and keep the band for emphasis. | `body` (1 or more): Blocks stacked under the band. Two to four blocks read best. |
| `callout-banner` | One filled panel across the slide near the top, holding a large title and a sentence. | A warning, a decision or a deadline the audience must not miss.<br>Avoid when: The message is a claim to remember, not something to act on. Use hero. | `message` (exactly 1): The sentence under the title inside the panel, as a text block.<br>`body` (optional): Supporting blocks below the panel. |

### Aliases

Second names that older decks use. They look the same as the layout next to them. Do not use them in new slides.

| Alias | Use instead |
|-------|-------------|
| `two-thirds-left` | `one-third-right` |
| `two-thirds-right` | `one-third-left` |

<!-- generated:layouts:end -->

## Slide-level fields a layout can read

Every layout has access to:

- `slide.title` and `slide.header` (rendered by helper functions `titleBlock(slide)` and `headerBlock(slide)`)
- `slide.align` for per-slide horizontal/vertical alignment (flat or per-zone form)
- `slide.transition` (the runtime stamps the class; layouts don't need to do anything)
- `slide.notes`, `slide.annotation` (consumed by speaker mode, not the layout)
- `slide.source` and `slide.hide_footer` (drawn by the renderer around the layout, see [Footer and source line](./features/footer.md))
- `slide.omit_from_agenda` (read by the agenda layout's fallback builder, not the slide's own layout)

### Per-zone alignment

Multi-zone layouts (`content`, `two-col`, `three-col`, `image-left`, `image-right`, `hero`, `agenda`, `compare`, `stats`, `big-number`, `timeline`, `author`, and all new structured / grid / asymmetric layouts) support separate alignment for the title strip and content body:

```json
"align": {
  "title":   { "horizontal": "left",   "vertical": "top"    },
  "content": { "horizontal": "center", "vertical": "middle" }
}
```

The flat form (`{"horizontal": ..., "vertical": ...}`) still works as a shortcut for both zones. Single-zone layouts (`cover`, `section`, `chapter`, `closing`, `author`, `quote`, `hero`, `callout-banner`, `full-image`, `picture-fill`, `title-only`) only have a content zone.

The title sits at the same spot on every titled slide unless you align it yourself. By default a body that leaves room is set larger, then placed a little above the middle of what is left (see [Balance](./design-system.md#balance)). `vertical: "top"` holds it under the title, `"middle"` and `"bottom"` place it there. In `content`, `agenda` and `big-number` the flat form moves title and content together.

## Agenda auto-build

The `agenda` layout falls back through three tiers:

1. **A manual `bullets` block** in the `items` slot. Wins if present.
2. **`heading` blocks** in the `items` slot. Their text becomes the list.
3. **The deck outline** from `ctx.deckOutline`: section markers if any exist, otherwise every path-filtered slide title.

Slide titles in the auto fallback skip any slide with `omit_from_agenda: true` (use this for cover, the agenda slide itself, closing slides).

Item count drives density: up to 8 items render in one column, 9 to 20 in two, more than 20 in three with smaller type. Columns read downwards.

## Validation

`Slide.parse` only checks structure. Whether a slide suits its layout depends on the registered layouts, including your own, so that is checked by the runtime:

```ts
import { formatIssues, validateDeck, validateSlide } from '@starside-io/verso-runtime'

const issues = validateDeck({ manifest, slides, registry })
console.log(formatIssues(issues))
```

`validateSlide(slide, registry)` checks a single slide. Both return a list of issues:

```ts
interface DeckIssue {
  severity: 'error' | 'warning'
  code: string      // Stable id, e.g. "unknown-slot"
  slideId?: string
  path?: string     // Block address ("left:0.1") or field ("layout", "slots.left")
  message: string   // What is wrong
  hint?: string     // What to do about it
}
```

| Code | Severity | Meaning |
|------|----------|---------|
| `unknown-layout` | error | The layout name is not registered. The hint lists the closest names. |
| `unknown-block-type` | error | A block type is not registered, at any depth. |
| `unknown-slot` | error | The layout has no slot with that name. |
| `slot-too-few-blocks`, `slot-too-many-blocks` | error | The slot's minimum or maximum is not met. |
| `slot-wrong-block-type` | error | The slot does not accept that block type. |
| `content-too-few-blocks`, `content-uneven-blocks`, `content-missing-image`, `content-missing-headings` | error | A flat `content` array cannot be split the way the layout needs. |
| `content-not-rendered` | warning | Blocks are in the file but the layout does not show them. |
| `missing-slide` | error | `slide_order` lists an id that has no slide. |
| `orphan-slide` | warning | A slide is not in `slide_order`. |
| `unknown-path` | warning | `path_include` / `path_exclude` names a path that `deck.json` does not define. |

The dev server, the editor and `verso build` refuse a slide with blocking errors and show the message. `unknown-layout`, `unknown-block-type` and `missing-slide` do not block, because the renderer has a fallback for them (`isBlockingIssue` tells them apart).

## Custom layouts

A layout is an object with a `name` and a `render` function. Example:

```ts
import { defineLayout, html } from '@starside-io/verso-runtime'

export const splitThirds = defineLayout({
  name: 'split-thirds',
  meta: {
    label: 'Split thirds',
    category: 'Custom',
    description: 'Narrow label column on the left, content on the right.',
    whenToUse: 'A definition or a key figure introduces a longer explanation.',
    usesTitle: false,
    usesHeader: false,
    slots: [
      { name: 'label', description: 'One heading or figure.', min: 1, max: 1 },
      { name: 'body', description: 'The explanation.', min: 1 },
    ],
    example: {
      id: 'terms',
      layout: 'split-thirds',
      slots: {
        label: [{ type: 'heading', text: 'Utilisation' }],
        body: [{ type: 'text', text: 'Parcels handled as a share of what the hub can sort.' }],
      },
    },
  },
  render: (_slide, ctx) => {
    const place = (name: string) => ctx.slots[name]?.map(({ block, path }) => ctx.block(block, path))
    return html`
      <div class="layout-split-thirds">
        <div class="left">${place('label')}</div>
        <div class="right">${place('body')}</div>
      </div>
    `
  },
})
```

`meta` is optional. A layout without it reads `ctx.blocks`, a flat list of the slide's blocks, and skips slot validation. With `meta`, add `legacyContent.toSlots` if the layout should also split a flat `content` array; by default everything goes to the first slot.

Register it in `verso.config.ts`:

```ts
import { splitThirds } from './layouts/split-thirds'

export default {
  layouts: [splitThirds],
}
```

Then any slide can use it:

```json
{
  "id": "intro",
  "layout": "split-thirds",
  "slots": {
    "label": [{ "type": "heading", "text": "Utilisation" }],
    "body": [{ "type": "text", "text": "Parcels handled as a share of what the hub can sort." }]
  }
}
```

### What `ctx` gives you

```ts
interface LayoutContext {
  pathId: string                 // The active path id
  colors: ResolvedColors         // Resolved color roles for this slide
  slots: Record<string, SlotBlock[]> // Path-filtered blocks by slot: { block, path }
  blocks: ContentBlock[]         // The same blocks as one flat list
  deckOutline: DeckOutlineEntry[] // Whole-deck outline (section markers + slide titles)
  block: (b, path?) => HTML      // Render a single block
  component: (c, props) => HTML  // Render a non-block custom component
}
```

`ctx.block(block, path)` is what you call to render a child block. The runtime wraps it in a `.verso-block` div with the right CSS variables. Pass the `path` that came with the slot entry so the block can be selected in the editor.

## CSS conventions

Slides are laid out on a fixed 1920x1080 canvas and scaled as a whole. [Design system](./design-system.md) lists the tokens, the shared classes and the `frame` options. In short:

- Write sizes in `px` or with tokens (`var(--fs-body)`, `var(--space-3)`). Never `vw`, `vh` or `rem`.
- Use color variables (`var(--color-primary)`) rather than hex literals, so themes propagate. For text in a brand color use the `-text` version (`var(--color-primary-text)`), which stays legible on every theme.
- Avoid `position: absolute` for primary content. The root element of your layout already fills the content area.

Built-in styles live next to each layout in `packages/layouts/src/layouts/<name>/layout.css`, on top of the shared files in `packages/layouts/src/css/`.
