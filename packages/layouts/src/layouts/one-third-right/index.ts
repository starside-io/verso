import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { renderAsymmetric } from '../../asymmetric.js'
import { splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: '2/3 left + 1/3 right',
  category: 'Asymmetric splits',
  description: 'Title above a wide left column and a narrow right column half its width.',
  whenToUse:
    'The main content comes first and the side column adds a takeaway, a caveat or a source note.',
  avoidWhen:
    'The side note is essential to understand the main content. Use one-third-left so it is read first.',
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
  example: {
    id: 'one-third-right',
    header: 'Cost baseline',
    title: 'Fixed site cost, not transport, drives the gap to peers',
    layout: 'one-third-right',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'Cost per parcel against the sector median' },
        {
          type: 'bullets',
          items: [
            'Sites and leases: $1.42 against $0.78',
            'Sorting labour: $0.96 against $0.71',
            'Line-haul: $0.88 against $0.90',
            'Last mile: $2.31 against $2.26',
          ],
        },
      ],
      right: [
        {
          type: 'card',
          tone: 'accent',
          header: 'So what',
          content: [
            {
              type: 'text',
              text: '70% of the gap closes by fixing the footprint. Carrier rates are already competitive.',
            },
          ],
        },
      ],
    },
  },
}

export const oneThirdRight = defineLayout({
  name: 'one-third-right',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'right'),
    minBlocks: 2,
    multipleOf: 2,
  },
  render: (slide, ctx) => renderAsymmetric('one-third-right', slide, ctx, 'right'),
})
