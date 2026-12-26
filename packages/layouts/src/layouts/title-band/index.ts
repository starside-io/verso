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
          type: 'text',
          text: 'Phase one covers the Lyon line, consultation, and the first two closures. Phase two returns to the board in March 2027.',
        },
        {
          type: 'bullets',
          items: [
            'Reversible until February 2027, when the first lease notice is served',
            'Funded from the approved 2026 capital budget',
            'Net cash positive by the end of 2027',
          ],
        },
      ],
    },
  },
}

export const titleBand = defineLayout({
  name: 'title-band',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    frame('title-band', slide, flow(slot(ctx, 'body'), ctx, 'verso-content verso-fill')),
})
