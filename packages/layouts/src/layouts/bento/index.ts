import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { frame, oneEach, renderBlock, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Bento',
  category: 'Grids',
  description: 'Magazine-style grid: one large lead tile with smaller tiles arranged around it.',
  whenToUse:
    'One headline item plus two to four supporting ones, where the hierarchy should be obvious.',
  avoidWhen: 'All items weigh the same. Use quad or icon-grid.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'hero',
      description:
        'The lead tile, about twice the size of the others. One card with the main message.',
      min: 1,
      max: 1,
    },
    {
      name: 'cells',
      description:
        'Smaller supporting tiles, one card each with a header and a sentence. Two to four.',
      min: 2,
    },
  ],
  example: {
    id: 'bento',
    header: 'Value at stake',
    title: 'The footprint is the largest lever, and it unlocks the other two',
    layout: 'bento',
    slots: {
      hero: [
        {
          type: 'card',
          header: '$31M a year from 2028',
          icon: 'chart-donut',
          content: [
            {
              type: 'chart',
              kind: 'donut',
              categories: ['Fewer sites', 'Automation', 'Carriers'],
              series: [{ name: 'Annual saving', values: [22, 6, 3] }],
              unit: '$M',
              highlight: { category: 'Fewer sites' },
            },
          ],
        },
      ],
      cells: [
        {
          type: 'card',
          header: 'Fewer sites',
          content: [
            {
              type: 'text',
              text: 'Four leases and their overhead go. Confirmed with finance, site by site.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Automation',
          content: [
            { type: 'text', text: 'Pays back only in full hubs, so it needs the closures first.' },
          ],
        },
        {
          type: 'card',
          header: 'Carriers',
          content: [
            { type: 'text', text: 'Shorter lanes and fuller trucks, once the network is fixed.' },
          ],
        },
      ],
    },
    source: 'Meridian Parcel cost model, base case (illustrative)',
  },
}

export const bento = defineLayout({
  name: 'bento',
  meta,
  legacyContent: { toSlots: oneEach(['hero'], 'cells'), minBlocks: 3 },
  render: (slide, ctx) => {
    const entries = [...slot(ctx, 'hero'), ...slot(ctx, 'cells')]
    return frame(
      'bento',
      slide,
      html`<div class="verso-tiles verso-bento" data-count="${entries.length}">${entries.map(
        (entry) => html`<div class="verso-tile">${renderBlock(entry, ctx)}</div>`,
      )}</div>`,
    )
  },
})
