import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { flow, headerBlock, oneEach, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Callout banner',
  category: 'Special',
  description:
    'One filled panel across the slide holding a large title and a sentence, at mid height.',
  whenToUse: 'A warning, a decision or a deadline the audience must not miss.',
  avoidWhen: 'The message is a claim to remember, not something to act on. Use hero.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'message',
      description: 'The sentence under the title inside the panel, as a text block.',
      min: 1,
      max: 1,
    },
    { name: 'body', description: 'Supporting blocks below the panel.' },
  ],
  example: {
    id: 'callout-banner',
    header: 'Deadline',
    title: 'Notice for the Novara lease is due by 30 June',
    layout: 'callout-banner',
    slots: {
      message: [
        {
          type: 'text',
          text: 'If we miss the date, the lease renews for five years and $5.9M of the annual saving is gone.',
        },
      ],
      body: [
        {
          type: 'chart',
          kind: 'column',
          categories: ['Dijon', 'Novara', 'Ulm', 'Grenoble'],
          series: [{ name: 'Annual saving', values: [6.1, 5.9, 5.2, 4.8] }],
          unit: '$M',
          highlight: { category: 'Novara' },
          y_axis: { label: 'Annual saving by closing site' },
        },
      ],
    },
    source: 'Meridian Parcel cost model and lease register (illustrative)',
  },
}

export const calloutBanner = defineLayout({
  name: 'callout-banner',
  meta,
  legacyContent: { toSlots: oneEach(['message'], 'body'), minBlocks: 1 },
  render: (slide, ctx) =>
    statement(
      'callout-banner',
      slide,
      html`
        <div class="verso-callout-banner">
          ${headerBlock(slide)}
          ${titleBlock(slide, 'verso-callout-banner-title')}
          ${flow(slot(ctx, 'message'), ctx, 'verso-callout-banner-body')}
        </div>
        ${flow(slot(ctx, 'body'), ctx, 'verso-callout-banner-after')}
      `,
    ),
})
