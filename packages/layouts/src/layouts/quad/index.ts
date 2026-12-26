import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { frame, renderBlock, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Quad (2x2)',
  category: 'Grids',
  description:
    'Four equal cells in a two by two grid parted by a cross of hairlines, each with its icon or number beside the text.',
  whenToUse: 'Exactly four items of equal importance, such as principles, segments or themes.',
  avoidWhen:
    'One item matters more than the others (use bento, which enlarges the first tile), or the items are risks (use a table in content, with value at stake, trigger, response and owner).',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'cells',
      description:
        'Exactly four blocks, filled left to right then top to bottom. Use a card with a header for each, and an icon unless the cell should show its number.',
      min: 4,
      max: 4,
    },
  ],
  example: {
    id: 'quad',
    header: 'Design principles',
    title: 'Four rules settle every trade-off in the programme',
    layout: 'quad',
    slots: {
      cells: [
        {
          type: 'card',
          header: 'Customers first',
          icon: 'users-three',
          content: [
            {
              type: 'text',
              text: 'No closure starts while next-day coverage in its region is below 92%. Cost never outranks service.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Prove, then move',
          icon: 'flask',
          content: [
            {
              type: 'text',
              text: 'Every new line runs in parallel for eight weeks before the first parcel moves for good.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Protect the peak',
          icon: 'calendar-check',
          content: [
            {
              type: 'text',
              text: 'Nothing changes in the network from October to January, whatever the plan says.',
            },
          ],
        },
        {
          type: 'card',
          header: 'One owner each',
          icon: 'user-focus',
          content: [
            {
              type: 'text',
              text: 'Each site has a single named lead, from the first staff meeting to the handover of the keys.',
            },
          ],
        },
      ],
    },
  },
}

export const quad = defineLayout({
  name: 'quad',
  meta,
  legacyContent: {
    toSlots: (blocks) => ({ cells: blocks.slice(0, 4).map((_, i) => i) }),
    minBlocks: 4,
  },
  render: (slide, ctx) => {
    const entries = slot(ctx, 'cells')
    return frame(
      'quad',
      slide,
      html`<div class="verso-tiles verso-quad" data-balance data-count="${entries.length}">${entries.map(
        (entry) => html`<div class="verso-tile">${renderBlock(entry, ctx)}</div>`,
      )}</div>`,
    )
  },
})
