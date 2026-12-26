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
    header: 'Governance',
    title: 'Four triggers pause a closure before customers notice a problem',
    layout: 'one-third-left',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'Who decides' },
        {
          type: 'text',
          text: 'The steering group meets every two weeks: COO in the chair, with finance, HR and the works council.',
        },
        {
          type: 'text',
          text: 'A trigger pauses the next closure at once. Only the group can lift the pause.',
        },
      ],
      right: [
        {
          type: 'table',
          columns: [{ label: 'What we watch', width: '36%' }, 'Today', 'Limit', 'Then we'],
          rows: [
            ['**Next-day coverage**', '94%', '92%', 'Keep both hubs running'],
            ['**Utilisation before peak**', '58%', '90%', 'Add carrier capacity'],
            ['**Leavers within 60 days**', '4%', '10%', 'Review the people plan'],
            ['**Parcels sorted wrongly**', '1.9%', '2.5%', 'Stop moving volume'],
          ],
        },
      ],
    },
    source: 'Meridian Parcel programme charter, operations data 2025 (illustrative)',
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
