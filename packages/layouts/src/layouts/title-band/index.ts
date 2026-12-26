import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { allInto, flow, frame, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Title band',
  category: 'Special',
  description:
    'Colored band across the top edge holding the title, with a single column of blocks beneath it.',
  whenToUse:
    'A content slide that should stand out in the run, such as a key recommendation or a summary.',
  avoidWhen:
    'Every slide would get one. Use content as the default and keep the band for emphasis.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'Blocks stacked under the band. Two to four blocks read best.',
      min: 1,
    },
  ],
  example: {
    id: 'title-band',
    header: 'Recommendation',
    title: 'Approve the three-hub network and release $11M for phase one',
    layout: 'title-band',
    slots: {
      body: [
        {
          type: 'table',
          columns: [
            { label: 'Phase', width: '16%' },
            { label: 'What it pays for', width: '42%' },
            'Release',
            'Amount',
          ],
          rows: [
            ['**Phase one**', 'Lyon line, consultation, first two closures', 'May 2026', '$11M'],
            ['**Phase two**', 'Turin and Mainz lines, last two closures', 'March 2027', '$8M'],
            ['**Total**', '', '', '**$19M**'],
          ],
          highlight_rows: [0],
          total_row: true,
        },
        {
          type: 'text',
          text: 'Reversible until the first lease notice in June. Phase two comes back to the board with audited savings.',
        },
      ],
    },
    source: 'Meridian Parcel programme budget (illustrative)',
  },
}

export const titleBand = defineLayout({
  name: 'title-band',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    frame('title-band', slide, flow(slot(ctx, 'body'), ctx, 'verso-content verso-fill')),
})
