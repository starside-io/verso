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
    header: 'People impact',
    title: 'Most affected staff move to a retained hub',
    layout: 'two-thirds-left',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'Of 410 affected roles' },
        {
          type: 'bullets',
          items: [
            '260 redeployed to the three retained hubs or to last-mile teams',
            '85 retire or leave voluntarily by the end of 2027',
            '65 receive a redundancy package above the legal minimum',
          ],
        },
      ],
      right: [
        {
          type: 'callout',
          tone: 'warn',
          text: 'Consultation takes at least 12 weeks and has to start before any lease notice.',
        },
      ],
    },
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
