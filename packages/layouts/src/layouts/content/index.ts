import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { allInto, flow, frame, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Content',
  category: 'Core',
  description: 'Title at the top left, then one full-width column of blocks stacked in order.',
  whenToUse:
    'One line of argument that reads top to bottom: a few bullets, a paragraph with a callout, a code sample.',
  avoidWhen:
    'The material has parallel parts. Use two-col, compare, quad or icon-grid so the structure is visible.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description:
        'Blocks stacked top to bottom across the full width. Two to four blocks read best.',
      min: 1,
    },
  ],
  example: {
    id: 'content',
    header: 'Executive summary',
    title: 'The programme returns its $19M, and $24M on top, by the end of 2028',
    layout: 'content',
    slots: {
      body: [
        {
          type: 'chart',
          kind: 'waterfall',
          categories: [
            'Phase one',
            'Phase two',
            'Saving 2027',
            'Saving 2028',
            'Net cash by end of 2028',
          ],
          series: [{ name: 'Cash effect', values: [-11, -8, 12, 31, 'total'] }],
          unit: '$M',
          annotations: [{ category: 'Saving 2028', text: 'First full year on three hubs' }],
        },
        {
          type: 'callout',
          tone: 'info',
          text: 'Decision needed today: start lease exit talks for the four closing sites.',
        },
      ],
    },
    source: 'Meridian Parcel cost model, base case (illustrative)',
  },
}

export const content = defineLayout({
  name: 'content',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    frame('content', slide, flow(slot(ctx, 'body'), ctx, 'verso-content verso-fill'), {
      groupable: true,
    }),
})
