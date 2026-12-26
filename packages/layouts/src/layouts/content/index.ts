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
    title: 'Consolidating to three hubs cuts logistics cost by 14% within 18 months',
    layout: 'content',
    slots: {
      body: [
        {
          type: 'bullets',
          items: [
            'Seven regional hubs run at 58% average utilisation; the three largest have room for the full volume.',
            'The programme saves $31M a year against a one-off spend of $19M.',
            'Next-day coverage stays at 94% because the retained hubs sit within 600 km of every major customer.',
          ],
        },
        {
          type: 'callout',
          tone: 'info',
          text: 'Decision needed today: approve lease exit talks for the four closing sites.',
        },
      ],
    },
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
