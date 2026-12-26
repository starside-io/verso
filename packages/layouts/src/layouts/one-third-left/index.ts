import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { renderAsymmetric } from '../../asymmetric.js'
import { splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: '1/3 left + 2/3 right',
  category: 'Asymmetric splits',
  description: 'Title above a narrow left column and a right column twice as wide.',
  whenToUse:
    'A short framing point, definition or key figure on the left sets up the detailed content on the right.',
  avoidWhen: 'Both sides carry the same amount of content. Use two-col.',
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
  example: {
    id: 'one-third-left',
    header: 'Selection criteria',
    title: 'Lyon, Turin and Mainz lead on every criterion that matters',
    layout: 'one-third-left',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'How we ranked' },
        {
          type: 'text',
          text: 'Seven hubs scored on reach, expansion room, lease terms and labour market. Reach counts double.',
        },
      ],
      right: [
        { type: 'heading', level: 3, text: 'Why these three' },
        {
          type: 'bullets',
          items: [
            'Lyon reaches 41% of customers overnight and has 9,000 square metres free',
            'Turin holds the only lease with an expansion option at a fixed price',
            'Mainz connects directly to the three largest retail clients',
            'Together they cover 94% of volume within 600 km',
          ],
        },
      ],
    },
  },
}

export const oneThirdLeft = defineLayout({
  name: 'one-third-left',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'right'),
    minBlocks: 2,
    multipleOf: 2,
  },
  render: (slide, ctx) => renderAsymmetric('one-third-left', slide, ctx, 'left'),
})
