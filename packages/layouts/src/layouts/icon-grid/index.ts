import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { allInto, frame, renderBlock, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Icon grid',
  category: 'Grids',
  description:
    'Even grid of small tiles, each led by an icon; columns adapt to the number of tiles.',
  whenToUse: 'Three to eight short, parallel items such as capabilities, features or team members.',
  avoidWhen: 'Each item needs a paragraph. Use quad for four or three-col for three.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'cells',
      description:
        'One card per item with an icon, a short header and a single sentence. Six fill the slide well.',
      min: 3,
    },
  ],
  example: {
    id: 'icon-grid',
    header: 'Capabilities',
    title: 'The new line gives the hubs six things they cannot do today',
    layout: 'icon-grid',
    slots: {
      cells: [
        {
          type: 'card',
          header: 'Single scan',
          icon: 'barcode',
          content: [
            {
              type: 'text',
              text: 'Parcels are identified once, at intake, and followed from there.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Live tracking',
          icon: 'map-pin',
          content: [
            { type: 'text', text: 'Customers see a position that is accurate to the hour.' },
          ],
        },
        {
          type: 'card',
          header: 'Late cut-off',
          icon: 'clock',
          content: [
            { type: 'text', text: 'Orders placed until 22:00 still leave the same night.' },
          ],
        },
        {
          type: 'card',
          header: 'Safer work',
          icon: 'shield-check',
          content: [{ type: 'text', text: 'Nobody lifts a parcel heavier than 15 kg by hand.' }],
        },
        {
          type: 'card',
          header: 'Lower energy',
          icon: 'leaf',
          content: [
            { type: 'text', text: 'Belts stop when empty, which uses a third less power.' },
          ],
        },
        {
          type: 'card',
          header: 'Early warning',
          icon: 'bell-ringing',
          content: [
            { type: 'text', text: 'The line reports a growing queue before it delays a truck.' },
          ],
        },
      ],
    },
    source: 'Meridian Parcel, Lyon pilot specification (illustrative)',
  },
}

export const iconGrid = defineLayout({
  name: 'icon-grid',
  meta,
  legacyContent: { toSlots: allInto('cells'), minBlocks: 3 },
  render: (slide, ctx) => {
    const entries = slot(ctx, 'cells')
    return frame(
      'icon-grid',
      slide,
      html`<div class="verso-tiles verso-icon-grid" data-balance data-count="${entries.length}">${entries.map(
        (entry) => html`<div class="verso-tile">${renderBlock(entry, ctx)}</div>`,
      )}</div>`,
    )
  },
})
