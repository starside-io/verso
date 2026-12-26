import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import type { QuoteBlock } from '@starside-io/verso-schema'
import { firstOfType, flow, headerBlock, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Quote',
  category: 'Structured',
  description:
    'A pull quote in large type, left aligned at mid height, with its attribution below.',
  whenToUse: 'A customer, employee or expert says it better than your own claim would.',
  avoidWhen:
    'The quote is one of several pieces of evidence. Put a quote block inside another layout.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'quote',
      description: 'The quote with its attribution (name and role). One or two sentences.',
      accepts: ['quote'],
      min: 1,
      max: 1,
    },
    { name: 'body', description: 'A line of context under the quote.' },
  ],
  example: {
    id: 'quote',
    header: 'Voice of the customer',
    layout: 'quote',
    slots: {
      quote: [
        {
          type: 'quote',
          text: 'I can plan around a slow delivery. I cannot plan around one that might be slow.',
          attribution: 'Head of e-commerce, fashion retailer, 40,000 parcels a month',
        },
      ],
    },
  },
}

export const quote = defineLayout({
  name: 'quote',
  meta,
  legacyContent: { toSlots: firstOfType('quote', 'quote', 'body') },
  render: (slide, ctx) => {
    const q = slot(ctx, 'quote')[0]?.block as QuoteBlock | undefined
    return statement(
      'quote',
      slide,
      html`
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${
          q
            ? html`
              <blockquote class="verso-pullquote">
                <p>${inline(q.text)}</p>
                ${q.attribution ? html`<cite>${inline(q.attribution)}</cite>` : ''}
              </blockquote>
            `
            : ''
        }
        ${flow(slot(ctx, 'body'), ctx)}
      `,
    )
  },
})
