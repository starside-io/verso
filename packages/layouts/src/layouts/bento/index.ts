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
    title: 'Footprint is the largest lever, and it unlocks the other three',
    layout: 'bento',
    slots: {
      hero: [
        {
          type: 'card',
          tone: 'primary',
          header: 'Consolidate the footprint',
          icon: 'buildings',
          content: [
            { type: 'heading', level: 1, text: '$22M a year' },
            {
              type: 'text',
              text: 'Four lease exits and shared overheads. Confirmed with finance, with 80% locked in by the second closure.',
            },
          ],
        },
      ],
      cells: [
        {
          type: 'card',
          header: 'Automation: $6M',
          content: [{ type: 'text', text: 'Fewer touches per parcel in the retained hubs.' }],
        },
        {
          type: 'card',
          header: 'Carriers: $3M',
          content: [{ type: 'text', text: 'Shorter lanes and fuller trucks.' }],
        },
        {
          type: 'card',
          header: 'Growth: not counted',
          content: [{ type: 'text', text: 'A later cut-off could add 3 points of conversion.' }],
        },
      ],
    },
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
