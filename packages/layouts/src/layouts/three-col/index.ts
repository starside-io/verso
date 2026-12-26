import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { columns, frame, splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Three columns',
  category: 'Core',
  description: 'Title above three equal columns of free-form blocks, side by side.',
  whenToUse:
    'Exactly three parallel items that each need more than a line, such as workstreams, options or customer segments.',
  avoidWhen: 'The items are sequential. Use process or timeline to show the order.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description: 'First column: a short heading, then its text or bullets.',
      min: 1,
    },
    { name: 'center', description: 'Second column, same block pattern as the first.', min: 1 },
    { name: 'right', description: 'Third column, same block pattern as the first.', min: 1 },
  ],
  example: {
    id: 'three-col',
    header: 'Pilot results',
    title: 'On all three measures the pilot line beats sorting by hand',
    layout: 'three-col',
    slots: {
      left: [
        {
          type: 'chart',
          kind: 'column',
          title: 'Sorting cost per parcel',
          categories: ['By hand', 'Pilot line'],
          series: [{ name: 'Cost', values: [0.96, 0.79] }],
          unit: { prefix: '$', decimals: 2 },
          highlight: { category: 'Pilot line' },
        },
        { type: 'text', text: 'One scan replaces three rounds of lifting, and overtime is gone.' },
      ],
      center: [
        {
          type: 'chart',
          kind: 'column',
          title: 'Parcels an hour',
          categories: ['By hand', 'Pilot line'],
          series: [{ name: 'Throughput', values: [4500, 10800] }],
          highlight: { category: 'Pilot line' },
        },
        {
          type: 'text',
          text: 'Enough to clear the morning queue before the first trucks leave at 04:30.',
        },
      ],
      right: [
        {
          type: 'chart',
          kind: 'column',
          title: 'Parcels sorted wrongly',
          categories: ['By hand', 'Pilot line'],
          series: [{ name: 'Errors', values: [1.9, 0.3] }],
          unit: '%',
          highlight: { category: 'Pilot line' },
        },
        {
          type: 'text',
          text: 'What remains are damaged labels, which the next release reads as well.',
        },
      ],
    },
    source: 'Meridian Parcel operations data, Lyon, weeks 5 to 14 of 2026 (illustrative)',
  },
}

export const threeCol = defineLayout({
  name: 'three-col',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'center', 'right'),
    minBlocks: 3,
    minBlocksHint: 'one per column',
    multipleOf: 3,
  },
  render: (slide, ctx) => frame('three-col', slide, columns(['left', 'center', 'right'], ctx)),
})
