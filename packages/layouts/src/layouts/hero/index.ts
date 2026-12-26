import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { allInto, flow, headerBlock, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Hero',
  category: 'Core',
  description:
    'Oversized title centred on the slide with a short supporting body under it, no image.',
  whenToUse:
    'The one claim the audience should remember, stated in the middle of the deck with a line of support.',
  avoidWhen: 'It is the opening slide or a divider. Use cover, section or chapter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'One or two short text blocks under the title.',
    },
  ],
  example: {
    id: 'hero',
    header: 'The idea',
    title: 'Fewer hubs. Faster parcels.',
    layout: 'hero',
    slots: {
      body: [
        {
          type: 'text',
          text: 'Closing four sites is how we reach more customers by the next morning.',
        },
      ],
    },
  },
}

export const hero = defineLayout({
  name: 'hero',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    statement(
      'hero',
      slide,
      html`${headerBlock(slide)}${titleBlock(slide, 'verso-hero-title')}${flow(slot(ctx, 'body'), ctx, 'verso-hero-body')}`,
      { horizontal: 'center' },
    ),
})
