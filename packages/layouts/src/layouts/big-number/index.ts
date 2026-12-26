import {
  type LayoutMeta,
  defineLayout,
  figure,
  figureChars,
  html,
} from '@starside-io/verso-runtime'
import type { HeadingBlock } from '@starside-io/verso-schema'
import { firstOfType, flow, frame, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Big number',
  category: 'Structured',
  description:
    'One figure in poster-size type on the left, with a line or two of context beside it.',
  whenToUse: 'A single number carries the point and deserves the whole slide.',
  avoidWhen: 'There are two or more figures. Use stats or kpi-band.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'number',
      description:
        'A heading whose text is the figure with its unit, for example "$4.2M" or "37%".',
      accepts: ['heading'],
      min: 1,
      max: 1,
    },
    {
      name: 'body',
      description:
        'What the number measures, the comparison that makes it meaningful, and the source.',
    },
  ],
  example: {
    id: 'big-number',
    header: 'Root cause',
    title: 'More than a third of parcels take a detour',
    layout: 'big-number',
    slots: {
      number: [{ type: 'heading', level: 1, text: '37%' }],
      body: [
        {
          type: 'text',
          text: 'of parcels pass through two hubs before delivery. At the best-run competitor it is 9%.',
        },
        {
          type: 'chart',
          kind: 'bar',
          categories: ['Meridian Parcel', 'Sector median', 'Best in sector'],
          series: [{ name: 'Parcels through two hubs', values: [37, 21, 9] }],
          unit: '%',
          highlight: { category: 'Meridian Parcel' },
        },
      ],
    },
    source: 'Meridian Parcel scan data, January to March 2026; industry benchmark (illustrative)',
  },
}

export const bigNumber = defineLayout({
  name: 'big-number',
  meta,
  legacyContent: { toSlots: firstOfType('heading', 'number', 'body'), minBlocks: 1 },
  render: (slide, ctx) => {
    const heading = slot(ctx, 'number')[0]?.block as HeadingBlock | undefined
    return frame(
      'big-number',
      slide,
      html`<div class="verso-big-number-row">
        ${heading ? html`<div class="verso-big-number" style="--chars:${figureChars(heading.text)}">${figure(heading.text)}</div>` : ''}
        ${flow(slot(ctx, 'body'), ctx, 'verso-big-number-body')}
      </div>`,
      { vertical: 'middle', groupable: true },
    )
  },
})
