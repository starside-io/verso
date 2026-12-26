import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { renderAsymmetric } from '../../asymmetric.js'
import { splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: '1/3 left + 2/3 right (alt)',
  category: 'Asymmetric splits',
  description: 'Narrow left column and wide right column; looks the same as one-third-left.',
  whenToUse: 'Only to keep older decks that name it. New slides should use one-third-left.',
  avoidWhen: 'You are choosing a layout for a new slide. Pick one-third-left.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description:
        'Narrow column (one third): a heading and a sentence, or a figure: a level 1 heading holding a number ("$15M") is set at poster size.',
      min: 1,
    },
    { name: 'right', description: 'Wide column (two thirds): the main content.', min: 1 },
  ],
  aliasOf: 'one-third-left',
  example: {
    id: 'two-thirds-right',
    header: 'Governance',
    title: 'One steering group takes every go or no-go decision',
    layout: 'two-thirds-right',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'Fortnightly' },
        {
          type: 'text',
          text: 'COO in the chair, with finance, operations, HR and the works council.',
        },
      ],
      right: [
        { type: 'heading', level: 3, text: 'What pauses a closure' },
        {
          type: 'bullets',
          items: [
            'Next-day coverage below 92% for two weeks running',
            'Retained hub utilisation above 90% before peak',
            'More than 10% of redeployed staff leaving within 60 days',
          ],
        },
      ],
    },
  },
}

export const twoThirdsRight = defineLayout({
  name: 'two-thirds-right',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'right'),
    minBlocks: 2,
    multipleOf: 2,
  },
  render: (slide, ctx) => renderAsymmetric('two-thirds-right', slide, ctx, 'left'),
})
