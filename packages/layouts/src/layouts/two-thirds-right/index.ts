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
    header: 'Selection',
    title: 'The three hubs we keep reach the most customers at the lowest site cost',
    layout: 'two-thirds-right',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'How we ranked' },
        {
          type: 'text',
          text: 'Seven hubs, scored on overnight reach, site cost, lease terms and room to expand. Reach counts double.',
        },
        {
          type: 'text',
          text: 'Lyon, Turin and Mainz lead on the first two and are the only sites with space for a sorting line.',
        },
      ],
      right: [
        {
          type: 'chart',
          kind: 'scatter',
          points: [
            { x: 41, y: 0.98, label: 'Lyon' },
            { x: 33, y: 1.1, label: 'Turin' },
            { x: 36, y: 1.15, label: 'Mainz' },
            { x: 17, y: 1.84, label: 'Dijon' },
            { x: 15, y: 1.95, label: 'Novara' },
            { x: 19, y: 1.98, label: 'Ulm' },
            { x: 11, y: 2.2, label: 'Grenoble' },
          ],
          x_axis: { label: 'Customers reached overnight', unit: '%', min: 0 },
          y_axis: { label: 'Site cost per parcel, 2025', unit: { prefix: '$' }, min: 0 },
          highlight: { category: ['Lyon', 'Turin', 'Mainz'] },
        },
      ],
    },
    source: 'Meridian Parcel hub scorecard, 2025 (illustrative)',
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
