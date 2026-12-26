import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { renderBlock, slot, withZones } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Quad (2x2)',
  category: 'Grids',
  description: 'Four equal bordered tiles in a two by two grid.',
  whenToUse: 'Exactly four items of equal importance, such as principles, risks or segments.',
  avoidWhen: 'One item matters more than the others. Use bento, which enlarges the first tile.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'cells',
      description:
        'Exactly four blocks, filled left to right then top to bottom. Use a card with a header and icon for each.',
      min: 4,
      max: 4,
    },
  ],
  example: {
    id: 'quad',
    header: 'Design principles',
    title: 'Four rules decide every trade-off in the programme',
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
              text: 'No closure starts while next-day coverage in its region is below 92%.',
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
              text: 'Every new line runs in parallel for eight weeks before volume shifts.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Protect the peak',
          icon: 'calendar-check',
          content: [
            { type: 'text', text: 'Nothing changes in the network between October and January.' },
          ],
        },
        {
          type: 'card',
          header: 'One owner each',
          icon: 'user-focus',
          content: [
            { type: 'text', text: 'Each site has a single named lead from notice to handover.' },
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
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const cells = slot(ctx, 'cells').map(
      (entry) => html`
      <div class="verso-quad-cell"><div class="verso-side-content">${renderBlock(entry, ctx)}</div></div>
    `,
    )
    return withZones('layout-quad', slide, z, html`<div class="verso-quad">${cells}</div>`)
  },
})
