import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { renderAsymmetric } from '../../asymmetric.js'
import { splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: '2/3 left + 1/3 right (alt)',
  category: 'Asymmetric splits',
  description: 'Wide left column and narrow right column; looks the same as one-third-right.',
  whenToUse: 'Only to keep older decks that name it. New slides should use one-third-right.',
  avoidWhen: 'You are choosing a layout for a new slide. Pick one-third-right.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    { name: 'left', description: 'Wide column (two thirds): the main content.', min: 1 },
    {
      name: 'right',
      description:
        'Narrow column (one third): a takeaway, risk or note. A level 1 heading holding a number ("$15M") is set at poster size.',
      min: 1,
    },
  ],
  aliasOf: 'one-third-right',
  example: {
    id: 'two-thirds-left',
    header: 'People',
    title: 'Six in ten affected colleagues move to a hub we keep',
    layout: 'two-thirds-left',
    slots: {
      left: [
        {
          type: 'chart',
          kind: 'donut',
          categories: ['Move to a hub we keep', 'Retire or leave by choice', 'Redundancy package'],
          series: [{ name: 'Roles affected', values: [260, 85, 65] }],
          highlight: { category: 'Move to a hub we keep' },
        },
      ],
      right: [
        {
          type: 'callout',
          tone: 'warn',
          text: 'Consultation takes at least 12 weeks and has to start before any lease notice goes out.',
        },
      ],
    },
    source: 'Meridian Parcel people plan, April 2026; 410 roles in total (illustrative)',
  },
}

export const twoThirdsLeft = defineLayout({
  name: 'two-thirds-left',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'right'),
    minBlocks: 2,
    multipleOf: 2,
  },
  render: (slide, ctx) => renderAsymmetric('two-thirds-left', slide, ctx, 'right'),
})
