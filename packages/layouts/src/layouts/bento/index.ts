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
        'The lead tile, about twice the size of the others. One card with the main message; a heading holding a number is set as a large figure.',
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
    title: 'Closing sites is the largest lever, and it unlocks the other two',
    layout: 'bento',
    slots: {
      hero: [
        {
          type: 'card',
          header: 'Fewer sites',
          icon: 'buildings',
          content: [
            { type: 'heading', level: 1, text: '$22M a year' },
            {
              type: 'text',
              text: 'Four leases and their overhead go. Confirmed with finance site by site, and complete once the last hub closes in September 2027.',
            },
          ],
        },
      ],
      cells: [
        {
          type: 'card',
          header: 'Automation',
          icon: 'robot',
          content: [
            {
              type: 'text',
              text: 'Worth **$6M a year**. New lines only pay back in full hubs, so they need the closures first.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Carrier contracts',
          icon: 'truck',
          content: [
            {
              type: 'text',
              text: 'Worth **$3M a year**. Lanes get shorter and trucks fuller once the network is fixed.',
            },
          ],
        },
        {
          type: 'card',
          header: 'Later cut-off',
          icon: 'clock',
          content: [
            {
              type: 'text',
              text: 'Not in the business case. In two test regions it won new orders within weeks.',
            },
          ],
        },
      ],
    },
    source: 'Meridian Parcel cost model, base case, savings from 2028 (illustrative)',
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
      html`<div class="verso-tiles verso-bento" data-balance data-count="${entries.length}">${entries.map(
        (entry) => html`<div class="verso-tile">${renderBlock(entry, ctx)}</div>`,
      )}</div>`,
    )
  },
})
