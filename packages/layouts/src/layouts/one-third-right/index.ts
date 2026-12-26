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
    title: 'Our sites, not our transport, make us 20% more expensive than peers',
    layout: 'one-third-right',
    slots: {
      left: [
        {
          type: 'chart',
          kind: 'bar',
          title: 'Cost per parcel by component, 2025',
          categories: ['Last mile', 'Sites and leases', 'Sorting labour', 'Line-haul'],
          series: [
            { name: 'Meridian Parcel', values: [2.31, 1.42, 0.96, 0.88] },
            { name: 'Sector median', values: [2.26, 0.78, 0.71, 0.9], tone: 'muted' },
          ],
          unit: { prefix: '$', decimals: 2 },
        },
      ],
      right: [
        {
          type: 'card',
          header: 'So what',
          content: [
            {
              type: 'text',
              text: 'We pay **$0.92** more per parcel than the median. Sites and leases explain 70% of it.',
            },
            {
              type: 'text',
              text: 'Carrier rates are already competitive, so another tender cannot close the gap. The footprint can.',
            },
          ],
          tone: 'accent',
        },
      ],
    },
    source: 'Meridian Parcel management accounts 2025; sector benchmark (illustrative)',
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
