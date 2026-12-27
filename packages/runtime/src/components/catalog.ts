import {
  AccentBarBlock,
  BadgeBlock,
  BulletsBlock,
  CalloutBlock,
  CardBlock,
  ChartBlock,
  CodeBlock,
  DividerBlock,
  DriverTreeBlock,
  EmbedBlock,
  GanttBlock,
  HeadingBlock,
  HtmlBlock,
  IconBlock,
  ImageBlock,
  MatrixBlock,
  PanelBlock,
  QuoteBlock,
  SvgBlock,
  TableBlock,
  TextBlock,
  type z,
} from '@starside-io/verso-schema'
import { type BlockField, defaultOf, describeType, isOptional, shapeOf } from './schema-fields.js'

export type { BlockField } from './schema-fields.js'

export type BlockCategory =
  | 'Text'
  | 'Data'
  | 'Media'
  | 'Containers'
  | 'Decoration'
  | 'Custom markup'

/**
 * Everything a tool or an author needs to know about a block type. The CLI
 * (`verso blocks`), docs/blocks.md and the AI skill are derived from this.
 */
export interface BlockCatalogEntry {
  type: string
  label: string
  category: BlockCategory
  /** One sentence: what it looks like on the slide. */
  description: string
  /** One sentence: the content it fits. */
  whenToUse: string
  avoidWhen: string
  /** Fields specific to this block. See `commonBlockFields` for the shared ones. */
  fields: BlockField[]
  /** Complete, valid blocks. */
  examples: Array<Record<string, unknown> & { type: string }>
}

type FieldNote = string | { description: string; default: unknown }

interface BlockSpec extends Omit<BlockCatalogEntry, 'fields'> {
  schema: z.ZodTypeAny
  /** What the schema cannot say: the meaning, and defaults applied by the renderer. */
  fields: Record<string, FieldNote>
}

const COMMON_NOTES: Record<string, string> = {
  id: 'Stable id. Rarely needed.',
  path_include: 'Show the block only in these paths.',
  path_exclude: 'Hide the block in these paths. Wins over path_include.',
  style_overrides: 'Color overrides for this block only.',
  align: 'Alignment override. Most layouts ignore it, cards use it.',
}

const toField = (name: string, schema: z.ZodTypeAny, note: FieldNote | undefined): BlockField => {
  // The catalog test fails when a schema field ships without a note.
  if (note === undefined) throw new Error(`Block field "${name}" has no description.`)
  const { description, default: rendered } =
    typeof note === 'string' ? { description: note, default: undefined } : note
  const fallback = defaultOf(schema) ?? rendered
  return {
    name,
    type: describeType(schema),
    required: !isOptional(schema),
    ...(fallback === undefined ? {} : { default: fallback }),
    description,
  }
}

const TONE = { description: 'Color role, resolved by the theme.' }

const specs = (): BlockSpec[] => [
  {
    schema: HeadingBlock,
    type: 'heading',
    label: 'Heading',
    category: 'Text',
    description: 'A line of display text in one of three sizes.',
    whenToUse:
      'Naming a column, group or step, or showing a figure at display size in a stat layout.',
    avoidWhen: 'It would repeat the slide title. Put the message in the title field instead.',
    fields: {
      level: '1 is the largest and suits figures, 2 names columns, 3 names cells and steps.',
      text: 'The heading. Takes inline formatting.',
    },
    examples: [
      { type: 'heading', level: 3, text: 'What drove the result' },
      { type: 'heading', level: 1, text: '$19M' },
    ],
  },
  {
    schema: TextBlock,
    type: 'text',
    label: 'Text',
    category: 'Text',
    description: 'A paragraph.',
    whenToUse: 'One or two sentences that explain a figure, a picture or a heading.',
    avoidWhen: 'It runs past three lines. Cut it, or move the detail to the speaker notes.',
    fields: { text: 'The paragraph. Takes inline formatting and line breaks.' },
    examples: [
      {
        type: 'text',
        text: 'Three automated hubs reach **96% of customers** within one day.',
      },
    ],
  },
  {
    schema: BulletsBlock,
    type: 'bullets',
    label: 'Bullets',
    category: 'Text',
    description: 'A bulleted list with up to two levels and optional icons as markers.',
    whenToUse: 'Three to five parallel points that support the slide title.',
    avoidWhen:
      'The items are numbers (chart or stat layout), a sequence (process or timeline layout), or a comparison (table or compare layout).',
    fields: {
      items:
        'Strings, or objects with a Phosphor icon and children. Children of children are not drawn.',
    },
    examples: [
      {
        type: 'bullets',
        items: [
          '**Fixed cost** falls 14% once four leases end',
          'Overtime disappears with the morning queue',
          'Mis-sorts drop below 0.5%',
        ],
      },
      {
        type: 'bullets',
        items: [
          {
            text: '**Lyon** is ready to scale',
            icon: 'check-circle',
            children: ['Ten weeks above target', 'Crew trained on both lines'],
          },
          { text: '**Turin** needs a new lease', icon: 'warning', iconTone: 'accent' },
        ],
      },
    ],
  },
  {
    schema: QuoteBlock,
    type: 'quote',
    label: 'Quote',
    category: 'Text',
    description: 'A quotation with an optional attribution line.',
    whenToUse: 'The words of a customer, employee or expert are the evidence.',
    avoidWhen: 'Nobody said it. A claim of your own belongs in the title or a callout.',
    fields: {
      text: 'The quotation, without quotation marks.',
      attribution: 'Name and role of the speaker.',
    },
    examples: [
      {
        type: 'quote',
        text: 'I stopped checking the tracking page. The parcel is just there at nine.',
        attribution: 'Pharmacy owner, Grenoble pilot region',
      },
    ],
  },
  {
    schema: TableBlock,
    type: 'table',
    label: 'Table',
    category: 'Data',
    description: 'A data table that right-aligns numeric columns on its own.',
    whenToUse: 'Several items compared on several criteria, or figures people will look up.',
    avoidWhen: 'One series tells the story. A chart shows a trend or a ranking faster.',
    fields: {
      columns: 'Column labels, or objects with an explicit alignment and CSS width.',
      rows: 'One array of strings per row. Write numbers the way they should read. `\\n` in a cell starts a new line. `:harvey-0:`, `:harvey-25:`, `:harvey-50:`, `:harvey-75:` and `:harvey-100:` draw a Harvey ball, for scoring options against criteria.',
      caption: 'Shown above the table.',
      density: {
        description: 'compact uses smaller type and tighter rows.',
        default: 'normal',
      },
      highlight_rows:
        'Zero-based indexes of rows to tint. The header does not count. Only the row name turns bold, unless it has bold words of its own.',
      highlight_columns: 'Zero-based indexes of columns to emphasise.',
      total_row: { description: 'Style the last row as a total.', default: false },
      zebra: { description: 'Light banding on every second row.', default: false },
    },
    examples: [
      {
        type: 'table',
        columns: [{ label: 'Option', width: '34%' }, 'Capex', 'Unit cost', 'Payback'],
        rows: [
          ['Upgrade all seven hubs', '$44M', '-4%', '9.1 years'],
          ['Consolidate to three', '$19M', '-14%', '2.6 years'],
          ['Outsource sorting', '$3M', '-6%', '1.2 years'],
        ],
        highlight_rows: [1],
      },
      {
        type: 'table',
        columns: [{ label: 'Option', width: '34%' }, 'Saving', 'Low investment', 'Service'],
        rows: [
          ['Upgrade all seven hubs', ':harvey-25:', ':harvey-0:', ':harvey-75:'],
          ['Consolidate to three', ':harvey-100:', ':harvey-50:', ':harvey-75:'],
          ['Outsource sorting', ':harvey-50:', ':harvey-100:', ':harvey-25:'],
        ],
        highlight_rows: [1],
      },
    ],
  },
  {
    schema: ChartBlock,
    type: 'chart',
    label: 'Chart',
    category: 'Data',
    description: 'A chart drawn as inline SVG in the theme colors, identical in every export.',
    whenToUse: 'The slide title makes a claim about numbers: a ranking, a trend, a mix, a bridge.',
    avoidWhen: 'There are only one or two numbers. Use big-number, stats or kpi-band.',
    fields: {
      kind: 'Pick it from the verb in the slide title.',
      title: 'Small heading above the plot. Leave it out when the slide title already says it.',
      categories: 'One label per value. Required for every kind except scatter.',
      series:
        'One value per category, null for missing data. Required for every kind except scatter. In a waterfall, "total" prints the running total: use it mid-series for a subtotal and at the end for the result.',
      points: 'Scatter only, and required there. size turns points into bubbles.',
      totals: 'Waterfall only: indexes of columns that are absolute totals instead of changes.',
      favorable:
        'Waterfall only: which direction is good news. Steps the other way turn red. Without it rises are dark and falls light in one neutral color. Set "decrease" on a bridge of costs.',
      tones:
        'Waterfall only: the color of single bars by category, such as { "Leases": "accent" }. Beats favorable and highlight.',
      unit: '"$M" gives $12M, "%" gives 12%, "users" gives 12 users. The object form is used verbatim.',
      value_labels: { description: 'Print values on the marks.', default: true },
      legend: {
        description: 'auto names series next to their marks where possible.',
        default: 'auto',
      },
      highlight:
        'The one thing the title is about. Everything else turns grey. For scatter, category is a point label.',
      annotations:
        'Short notes attached to a category by a short line, in the color of the mark they are about. On a line chart with a highlighted series the note marks the point of that series. Not available on donut.',
      y_axis:
        'The value axis (horizontal on bar charts). Bars and areas must start at zero. label prints its name above the plot.',
      reference_lines:
        'Up to three dashed lines across the plot, such as a target, a budget or break-even. The value is printed after the label, unless the label already contains it ("Break-even: 90"). Neutral by default, tone gives it a brand color. Not on donut, waterfall or scatter.',
      forecast_from:
        'The first category that is a forecast. Marks from there on are light with an outline (dashed on lines), behind a divider, and "2027" is printed as "2027F". Bars, columns, lines and areas only.',
      growth:
        'Brackets for the change between two categories, up to three. Without a label they print the percent change, or the CAGR when both categories are years at least two apart. series picks one of several, stacks use their total. column, stacked-column, line and area only.',
      x_axis:
        'On scatter charts the horizontal axis. On the other kinds label names the categories, such as "Number of sites", and "show": false hides the names under columns, waterfalls, lines and areas. That happens by itself when label_width is set and the next block is a table with the same names as column labels; "show": true brings them back.',
      sort: {
        description: 'Order by value or stack total. Bars, columns and donuts only.',
        default: 'none',
      },
      aspect:
        'The tallest shape the chart may take. Leave it out and the chart uses the space it gets. The chart always spans its column, so with little height it is flatter than asked.',
      label_width:
        'Column and stacked-column only: room kept free to the left of the plot, for a table with the same categories below. Set it to the width of the first column of that table, such as "30%".',
      source:
        'Where the numbers come from, printed below the plot. Use it when two charts on one slide have different sources. Otherwise set `source` on the slide.',
    },
    examples: [
      {
        type: 'chart',
        kind: 'bar',
        categories: ['Onboarding', 'Integrations', 'Price', 'Support'],
        series: [{ name: 'Share of churned accounts', values: [38, 21, 17, 12] }],
        unit: '%',
        sort: 'desc',
        highlight: { category: 'Onboarding' },
        source: 'Exit survey, 412 accounts, 2025',
      },
      {
        type: 'chart',
        kind: 'waterfall',
        categories: ['Cost 2025', 'Leases', 'Labour', 'Line-haul', 'Cost 2028'],
        series: [{ name: 'Cost per parcel', values: [5.57, -0.48, -0.36, 0.06, 'total'] }],
        totals: [0],
        unit: { prefix: '$', decimals: 2 },
        favorable: 'decrease',
        source: 'Network model, base case',
      },
      {
        type: 'chart',
        kind: 'column',
        categories: ['2023', '2024', '2025', '2026', '2027'],
        series: [{ name: 'Revenue', values: [58, 79, 121, 148, 170] }],
        unit: '$M',
        forecast_from: '2026',
        growth: [{ from: '2023', to: '2025' }],
        reference_lines: [{ value: 100, label: 'Break-even' }],
        source: 'Management accounts, 2026 and 2027 from the approved plan',
      },
    ],
  },
  {
    schema: MatrixBlock,
    type: 'matrix',
    label: '2x2 matrix',
    category: 'Data',
    description:
      'A square of four quadrants between two named axes, with a labelled dot for every item.',
    whenToUse:
      'Sorting options by judgement on two criteria, such as value against ease, to say which come first.',
    avoidWhen:
      'The positions are measured values (use a scatter chart), or there are more than two criteria (use a table with Harvey balls).',
    fields: {
      x_axis:
        'The horizontal axis: its name, and the names of its left (low) and right (high) end. The ends default to "Low" and "High".',
      y_axis: 'The vertical axis. low is at the bottom, high at the top.',
      quadrants: 'A name of one to three words in the outer corner of each quadrant.',
      items:
        'x and y run from 0 (low) to 1 (high), 0.5 is the line between quadrants. highlight marks the one or two items the title is about and turns the others grey. Up to about eight fit.',
    },
    examples: [
      {
        type: 'matrix',
        x_axis: { label: 'Ease of delivery', low: 'Hard', high: 'Easy' },
        y_axis: { label: 'Saving a year' },
        quadrants: {
          top_left: 'Big bets',
          top_right: 'Do first',
          bottom_left: 'Drop',
          bottom_right: 'Quick wins',
        },
        items: [
          { label: 'Close four sites', x: 0.3, y: 0.88, highlight: true },
          { label: 'Automate sorting', x: 0.36, y: 0.32 },
          { label: 'Renegotiate carriers', x: 0.8, y: 0.2 },
        ],
      },
    ],
  },
  {
    schema: GanttBlock,
    type: 'gantt',
    label: 'Gantt',
    category: 'Data',
    description:
      'A plan with a row per activity, grouped into workstreams, and bars and diamonds on a time scale.',
    whenToUse:
      'Activities overlap or wait for each other, and the audience has to see when each one runs.',
    avoidWhen:
      'There are only a few dates (use the timeline layout), or each phase needs its own list of points (use the roadmap layout).',
    fields: {
      columns:
        'The time scale: 2 to 24 weeks, months or quarters of equal length. Every label once.',
      workstreams:
        'Groups of rows. A row has a bar from start to end, milestones (diamonds with a label), or both. Positions are column labels or numbers: "Q2" starts a bar at the beginning of that column, ends it at the end, and puts a milestone in its middle. 1.5 is the middle of the second column. tone colors a bar: leave it out for grey and give primary to the rows the title is about.',
      today: 'A vertical line at this position. The label defaults to "Today".',
      legend:
        'What the bar colors mean, below the plan. Needed as soon as there are two. An entry without a tone explains the grey bars: { "label": "Preparation" }.',
    },
    examples: [
      {
        type: 'gantt',
        columns: ['Q1', 'Q2', 'Q3', 'Q4'],
        workstreams: [
          {
            label: 'Automation',
            rows: [
              {
                label: 'Install the Lyon line',
                start: 'Q1',
                end: 'Q2',
                milestones: [{ at: 2, label: 'Load test' }],
              },
            ],
          },
          {
            label: 'Closures',
            rows: [
              { label: 'Dijon and Novara', start: 2, end: 2.7, tone: 'primary' },
              { label: 'Ulm and Grenoble', start: 'Q4', end: 'Q4', tone: 'primary' },
            ],
          },
        ],
        today: { at: 0.5 },
      },
    ],
  },
  {
    schema: DriverTreeBlock,
    type: 'driver-tree',
    label: 'Driver tree',
    category: 'Data',
    description:
      'A metric broken down from left to right into what drives it, as connected boxes with values.',
    whenToUse: 'Showing which driver explains a result, or where a target has to come from.',
    avoidWhen:
      'There is only one level of parts. A waterfall or a stacked bar shows the sizes as well.',
    fields: {
      root: 'The metric on the left. Every node has a label, and optionally a value, a delta (the change, or the gap to a target), a tone and children. operator says how the children combine: "+", "-", "*" or "/". Two to four levels and up to six end nodes fit. Give a tone only to the path the title is about.',
    },
    examples: [
      {
        type: 'driver-tree',
        root: {
          label: 'Cost per parcel',
          value: '$5.57',
          operator: '+',
          children: [
            {
              label: 'Sites',
              value: '$1.42',
              tone: 'primary',
              operator: '/',
              children: [
                { label: 'Site cost a year', value: '$57M' },
                { label: 'Parcels a year', value: '40.0M' },
              ],
            },
            { label: 'Everything else', value: '$4.15' },
          ],
        },
      },
    ],
  },
  {
    schema: ImageBlock,
    type: 'image',
    label: 'Image',
    category: 'Media',
    description: 'A picture with an optional caption.',
    whenToUse: 'A photo, screenshot or map that is itself the evidence.',
    avoidWhen: 'It only decorates. Stock photos next to bullets add nothing.',
    fields: {
      src: 'A file in assets/ ("assets/plant.jpg") or an http(s) URL.',
      alt: 'Description for screen readers. Always set it.',
      caption: 'Shown below the picture. Takes inline formatting.',
    },
    examples: [
      {
        type: 'image',
        src: 'https://placehold.co/1200x800/1f3a5f/f4f6f8?text=Lyon+hub',
        alt: 'Sorting line at the Lyon hub during the morning shift',
        caption: 'Lyon hub, week ten of the pilot',
      },
    ],
  },
  {
    schema: CodeBlock,
    type: 'code',
    label: 'Code',
    category: 'Media',
    description: 'Monospaced source code on its own surface, without syntax highlighting.',
    whenToUse: 'A technical audience needs to read the exact snippet.',
    avoidWhen: 'It is longer than about 15 lines. Show the part that matters.',
    fields: {
      language: 'Language tag, for custom highlighters.',
      source: 'The code, with \\n for line breaks. No inline formatting.',
    },
    examples: [
      {
        type: 'code',
        language: 'ts',
        source: "const parcel = await scan(belt)\nawait route(parcel, { hub: 'lyon' })",
      },
    ],
  },
  {
    schema: EmbedBlock,
    type: 'embed',
    label: 'Embed',
    category: 'Media',
    description: 'A live iframe that is replaced by a static fallback in PDF and PNG exports.',
    whenToUse: 'A video or prototype is shown live, from the browser.',
    avoidWhen: 'The deck is sent as a PDF. Use an image with a link instead.',
    fields: {
      src: 'The embed URL, not the share URL ("youtube.com/embed/...").',
      title: { description: 'Accessible name and fallback heading.', default: 'Embedded content' },
      aspect: { description: 'Shape of the frame.', default: '16:9' },
      fallback_src: 'Image shown in exports.',
      fallback_text: 'Text shown in exports when there is no fallback image. Default: the src.',
      allow: 'iframe allow attribute. The default covers autoplay, clipboard and fullscreen.',
    },
    examples: [
      {
        type: 'embed',
        src: 'https://www.youtube.com/embed/aqz-KE-bpKQ',
        title: 'Two minute tour of the sorting line',
        fallback_text: 'Watch the tour in the online version of this deck.',
      },
    ],
  },
  {
    schema: CardBlock,
    type: 'card',
    label: 'Card',
    category: 'Containers',
    description: 'A padded box with an optional header and icon that groups other blocks.',
    whenToUse: 'One discrete, named unit in a grid layout: a metric, an option, a segment.',
    avoidWhen: 'It would wrap ordinary text. Boxes around everything flatten the hierarchy.',
    fields: {
      tone: { ...TONE, default: 'surface' },
      variant: {
        description: 'soft tints the background, solid fills it, outline only draws a border.',
        default: 'soft',
      },
      padding: { description: 'Inner spacing.', default: 'md' },
      header: 'Label above the content. Replaces a heading block inside the card.',
      icon: 'Phosphor icon next to the header.',
      iconWeight: { description: 'Drawing style of the icon.', default: 'regular' },
      iconTone: 'Color role of the icon. Default: the card tone.',
      content: 'The blocks inside. Any type, nesting included.',
    },
    examples: [
      {
        type: 'card',
        header: 'Cost per parcel',
        content: [
          { type: 'heading', level: 1, text: '$4.71' },
          { type: 'text', text: 'down from $5.57' },
        ],
      },
    ],
  },
  {
    schema: PanelBlock,
    type: 'panel',
    label: 'Panel',
    category: 'Containers',
    description: 'A large tinted area that can bleed to the slide edge.',
    whenToUse: 'Setting one side or band of a slide apart from the rest.',
    avoidWhen: 'The content is a small unit. Use a card.',
    fields: {
      tone: { ...TONE, default: 'primary' },
      variant: { description: 'Same options as on cards.', default: 'soft' },
      bleed: { description: 'Sides that extend past the slide padding.', default: 'none' },
      content: 'The blocks inside. Any type, nesting included.',
    },
    examples: [
      {
        type: 'panel',
        tone: 'primary',
        content: [
          { type: 'heading', level: 3, text: 'Decision requested today' },
          { type: 'text', text: 'Release $19M for three automated hubs.' },
        ],
      },
    ],
  },
  {
    schema: CalloutBlock,
    type: 'callout',
    label: 'Callout',
    category: 'Decoration',
    description: 'A single highlighted statement with a colored edge.',
    whenToUse: 'The one caveat, condition or implication the audience must not miss.',
    avoidWhen: 'There is already one on the slide. Two callouts cancel each other out.',
    fields: {
      tone: 'info for context, warn for risks, success for wins, danger for blockers.',
      text: 'One sentence. Takes inline formatting.',
    },
    examples: [
      {
        type: 'callout',
        tone: 'warn',
        text: 'The saving depends on closing two sites **before** the 2027 peak.',
      },
    ],
  },
  {
    schema: BadgeBlock,
    type: 'badge',
    label: 'Badge',
    category: 'Decoration',
    description: 'A small rounded label.',
    whenToUse: 'Labelling a category that repeats across cards, such as a region or a phase.',
    avoidWhen: 'It announces a status or decorates a title. It reads as clutter.',
    fields: {
      tone: { ...TONE, default: 'accent' },
      variant: { description: 'Same options as on cards.', default: 'soft' },
      text: 'One or two words.',
    },
    examples: [{ type: 'badge', tone: 'muted', text: 'Phase 1' }],
  },
  {
    schema: IconBlock,
    type: 'icon',
    label: 'Icon',
    category: 'Decoration',
    description: 'One Phosphor icon in a theme color.',
    whenToUse: 'A single large glyph that anchors a cell in icon-grid or quad.',
    avoidWhen: 'It sits next to body text, or every item gets one without adding meaning.',
    fields: {
      name: 'Phosphor name in kebab-case, for example "truck" or "chart-line-up".',
      weight: { description: 'Drawing style.', default: 'regular' },
      size: { description: 'Pixels at 1920x1080.', default: 32 },
      tone: { ...TONE, default: 'primary' },
      label: 'Accessible name. Leave it out for decorative icons.',
    },
    examples: [{ type: 'icon', name: 'truck', weight: 'duotone', size: 64 }],
  },
  {
    schema: AccentBarBlock,
    type: 'accent-bar',
    label: 'Accent bar',
    category: 'Decoration',
    description: 'A short colored bar.',
    whenToUse: 'Marking the start of the key column or statement, once per slide.',
    avoidWhen: 'The layout already draws a rule or band.',
    fields: {
      tone: { ...TONE, default: 'accent' },
      size: { description: 'Thickness.', default: 'thick' },
      orientation: { description: 'Direction.', default: 'horizontal' },
    },
    examples: [{ type: 'accent-bar', tone: 'accent' }],
  },
  {
    schema: DividerBlock,
    type: 'divider',
    label: 'Divider',
    category: 'Decoration',
    description: 'A thin horizontal rule.',
    whenToUse: 'Separating two groups of blocks that share a column.',
    avoidWhen: 'White space or a heading already separates them.',
    fields: { tone: { ...TONE, default: 'muted' } },
    examples: [{ type: 'divider' }],
  },
  {
    schema: SvgBlock,
    type: 'svg',
    label: 'SVG',
    category: 'Custom markup',
    description: 'A hand-written SVG drawing, sanitized when the slide renders.',
    whenToUse: 'A diagram that no chart, table or layout can express, such as a system map.',
    avoidWhen: 'A chart block or a layout such as process does the job.',
    fields: {
      source:
        'One complete <svg> element with a viewBox. Color it with var(--color-primary) and currentColor.',
      alt: 'Description for screen readers. Always set it.',
      width: 'CSS length, for example "70%". Default: the full width available.',
      height: 'CSS length, for example "420px".',
    },
    examples: [
      {
        type: 'svg',
        alt: 'Parcels flow from pickup through one hub to delivery',
        width: '80%',
        source:
          '<svg viewBox="0 0 600 120"><g fill="none" stroke="var(--color-primary)" stroke-width="3"><rect x="5" y="30" width="150" height="60"/><rect x="225" y="30" width="150" height="60"/><rect x="445" y="30" width="150" height="60"/></g><path d="M155 60H225M375 60H445" stroke="var(--color-secondary)" stroke-width="3"/><g fill="currentColor" font-size="24" text-anchor="middle"><text x="80" y="68">Pickup</text><text x="300" y="68">Hub</text><text x="520" y="68">Delivery</text></g></svg>',
      },
    ],
  },
  {
    schema: HtmlBlock,
    type: 'html',
    label: 'HTML',
    category: 'Custom markup',
    description: 'Hand-written HTML with scoped CSS, sanitized when the slide renders.',
    whenToUse: 'A one-off arrangement of text that no layout or block offers.',
    avoidWhen: 'Anything else works. Custom markup does not follow later layout changes.',
    fields: {
      source: 'The markup. Scripts, forms, iframes and event handlers are removed.',
      css: 'Styles for this block only. Use the theme variables for colors, var(--fs-body) and px for sizes, never rem or vw.',
    },
    examples: [
      {
        type: 'html',
        source: '<div class="path"><b>7 hubs</b><span>becomes</span><b class="to">3 hubs</b></div>',
        css: '.path { display: flex; gap: var(--space-4); align-items: baseline; font-size: var(--fs-body); } .path b { font-size: var(--fs-headline); } .path .to { color: var(--color-primary-text); }',
      },
    ],
  },
]

const buildCatalog = (): BlockCatalogEntry[] =>
  specs().map(({ schema, fields: notes, ...entry }) => {
    const own = Object.entries(shapeOf(schema)).filter(
      ([name]) => name !== 'type' && !Object.hasOwn(COMMON_NOTES, name),
    )
    return {
      ...entry,
      fields: own
        .map(([name, field]) => toField(name, field, notes[name]))
        .sort((a, b) => Number(b.required) - Number(a.required)),
    }
  })

const buildCommonFields = (): BlockField[] => {
  const shape = shapeOf(TextBlock)
  return Object.entries(COMMON_NOTES).map(([name, note]) => toField(name, shape[name]!, note))
}

// Marked pure so browser bundles that never read the catalog can drop it.
/** Metadata of every built-in block type. */
export const blockCatalog: BlockCatalogEntry[] = /* @__PURE__ */ buildCatalog()

/** Optional fields every block accepts. */
export const commonBlockFields: BlockField[] = /* @__PURE__ */ buildCommonFields()
