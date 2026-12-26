import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { flow, headerBlock, oneEach, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Callout banner',
  category: 'Special',
  description:
    'One filled panel across the slide near the top, holding a large title and a sentence.',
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
    title: 'Lease notice for Turin South is due by 30 June',
    layout: 'callout-banner',
    slots: {
      message: [
        {
          type: 'text',
          text: 'Missing the date renews the lease for five years and removes $5.4M of the annual saving.',
        },
      ],
      body: [
        {
          type: 'bullets',
          items: ['Legal has the notice drafted', 'Board approval is the only open item'],
        },
      ],
    },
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
      // From the top, so that the title keeps its place whatever follows it.
      { vertical: 'top' },
    ),
})
