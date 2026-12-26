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
    title: 'Notice for the Novara lease is due by 30 June',
    layout: 'callout-banner',
    slots: {
      message: [
        {
          type: 'text',
          text: 'Miss it, and the lease renews for five years. That costs $5.9M a year.',
        },
      ],
      body: [
        {
          type: 'table',
          density: 'compact',
          columns: [
            { label: 'Closing site', width: '28%' },
            'Notice due',
            'Lease ends',
            'Annual saving',
          ],
          rows: [
            ['**Novara**', '30 June 2026', 'March 2027', '$5.9M'],
            ['Dijon', '31 July 2026', 'March 2027', '$6.1M'],
            ['Ulm', '31 December 2026', 'September 2027', '$5.2M'],
            ['Grenoble', '31 December 2026', 'September 2027', '$4.8M'],
          ],
          highlight_rows: [0],
        },
      ],
    },
    source: 'Meridian Parcel lease register and cost model (illustrative)',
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
