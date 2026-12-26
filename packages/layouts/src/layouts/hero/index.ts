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
    header: 'The core idea',
    title: 'Fewer hubs, faster parcels',
    layout: 'hero',
    slots: {
      body: [
        {
          type: 'text',
          text: 'A smaller, automated network delivers to more customers next day, at 14% lower cost.',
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
