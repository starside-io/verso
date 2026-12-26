import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { headerBlock, oneEach, renderAll, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Callout banner',
  category: 'Special',
  description:
    'One tinted panel with an accent edge holding the title and a sentence, in the middle of the slide.',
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
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    // Single full-width attention banner. The slide title becomes the banner
    // headline, `message` the supporting sentence. `body` sits below the banner.
    const message = slot(ctx, 'message')
    const body = slot(ctx, 'body')
    return html`
      <div class="layout-callout-banner" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        <div class="verso-callout-banner">
          ${headerBlock(slide)}
          ${slide.title ? html`<h1 class="verso-callout-banner-title">${inline(slide.title)}</h1>` : ''}
          ${message.length > 0 ? html`<div class="verso-callout-banner-body">${renderAll(message, ctx)}</div>` : ''}
        </div>
        ${body.length > 0 ? html`<div class="verso-callout-banner-after">${renderAll(body, ctx)}</div>` : ''}
      </div>
    `
  },
})
