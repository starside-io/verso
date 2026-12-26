import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import type { QuoteBlock } from '@starside-io/verso-schema'
import {
  firstOfType,
  headerBlock,
  renderAll,
  resolveAlign,
  slot,
  titleBlock,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Quote',
  category: 'Structured',
  description: 'A pull quote in large type, centred, with its attribution below.',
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
    const { h, v } = resolveAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    const q = slot(ctx, 'quote')[0]?.block as QuoteBlock | undefined
    return html`
      <div class="layout-quote" data-h="${h}" data-v="${v}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${
          q
            ? html`
              <blockquote class="verso-pullquote">
                <p>${q.text}</p>
                ${q.attribution ? html`<cite>${q.attribution}</cite>` : ''}
              </blockquote>
            `
            : ''
        }
        ${renderAll(slot(ctx, 'body'), ctx)}
      </div>
    `
  },
})
