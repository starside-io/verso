import {
  type LayoutMeta,
  defineLayout,
  html,
  inline,
  inlineToPlainText,
} from '@starside-io/verso-runtime'
import type { QuoteBlock } from '@starside-io/verso-schema'
import { firstOfType, flow, frame, headerBlock, slot, statement } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Quote',
  category: 'Structured',
  description:
    'A pull quote filling the slide, larger the shorter it is, left aligned at mid height with its attribution below. With a title, the title takes its usual place and the quote the space under it.',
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
          attribution: 'Head of e-commerce, fashion retailer',
        },
      ],
    },
    source: 'Customer interviews, March 2026 (illustrative)',
  },
}

export const quote = defineLayout({
  name: 'quote',
  meta,
  legacyContent: { toSlots: firstOfType('quote', 'quote', 'body') },
  render: (slide, ctx) => {
    const q = slot(ctx, 'quote')[0]?.block as QuoteBlock | undefined
    // Short quotes fill the slide as type, long ones step down to stay a block.
    const length = inlineToPlainText(q?.text).length
    const size = length <= 70 ? 'xl' : length <= 140 ? 'lg' : length <= 240 ? 'md' : 'sm'
    const body = html`
      ${
        q
          ? html`
            <blockquote class="verso-pullquote" data-size="${size}">
              <p>${inline(q.text)}</p>
              ${q.attribution ? html`<cite>${inline(q.attribution)}</cite>` : ''}
            </blockquote>
          `
          : ''
      }
      ${flow(slot(ctx, 'body'), ctx)}
    `
    // With a title the claim sits where every other title does and the quote
    // backs it up. Without one the quote is the slide.
    return slide.title
      ? frame('quote', slide, body, { vertical: 'middle' })
      : statement('quote', slide, html`${headerBlock(slide)}${body}`)
  },
})
