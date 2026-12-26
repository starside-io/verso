import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { columns, frame, splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Two columns',
  category: 'Core',
  description:
    'Title above two equal columns of free-form blocks, each headed by a ruled column title.',
  whenToUse:
    'Two related bodies of content with equal weight, such as findings and implications, or text beside a table.',
  avoidWhen:
    'The two sides are alternatives being judged against each other. Use compare, which labels and frames each side.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description: 'Left column, read first. Open with a short heading.',
      min: 1,
    },
    { name: 'right', description: 'Right column. Match the block pattern of the left.', min: 1 },
  ],
  example: {
    id: 'two-col',
    header: 'Diagnostic',
    title: 'Volume moved online and the network did not follow',
    layout: 'two-col',
    slots: {
      left: [
        {
          type: 'chart',
          kind: 'stacked-column',
          title: 'Share of parcels by origin',
          categories: ['2021', '2022', '2023', '2024', '2025'],
          series: [
            { name: 'Online', values: [22, 32, 43, 53, 61] },
            { name: 'Stores', values: [78, 68, 57, 47, 39] },
          ],
          unit: '%',
        },
      ],
      right: [
        {
          type: 'chart',
          kind: 'bar',
          title: 'Utilisation by hub, 2025',
          categories: ['Lyon', 'Turin', 'Mainz', 'Dijon', 'Novara', 'Ulm', 'Grenoble'],
          series: [{ name: 'Utilisation', values: [72, 68, 66, 50, 48, 46, 41] }],
          unit: '%',
          highlight: { category: ['Dijon', 'Novara', 'Ulm', 'Grenoble'] },
          reference_lines: [{ value: 58, label: 'Network' }],
        },
      ],
    },
    source: 'Meridian Parcel volume and capacity data, 2021 to 2025 (illustrative)',
  },
}

export const twoCol = defineLayout({
  name: 'two-col',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'right'),
    minBlocks: 2,
    minBlocksHint: 'one per column',
    multipleOf: 2,
  },
  render: (slide, ctx) => frame('two-col', slide, columns(['left', 'right'], ctx)),
})
