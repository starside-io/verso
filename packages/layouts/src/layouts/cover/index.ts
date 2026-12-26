import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, flow, ornament, slot, slotImage, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Cover',
  category: 'Openers / closers',
  description:
    'Filled opening slide: large title on the left, a kicker above, a byline under a short accent rule. A quiet band down the right edge, or a picture if you give one. The fill is the primary color on light themes and the surface color on dark ones. Cover art with a background of its own should use the same.',
  whenToUse: 'First slide of the deck: what this is, for whom, and when.',
  avoidWhen: 'You are opening a part inside the deck. Use section or chapter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'Byline: audience, date or presenter, in one or two text blocks.',
    },
    {
      name: 'image',
      description: 'Optional photo down the right third, edge to edge. Portrait format crops best.',
      accepts: ['image'],
      max: 1,
    },
  ],
  example: {
    id: 'cover',
    header: 'Operating Committee',
    title: 'Redesigning the delivery network',
    layout: 'cover',
    slots: {
      body: [
        { type: 'text', text: 'Discussion document' },
        { type: 'text', text: 'Meridian Parcel, 14 May 2026' },
      ],
      image: [
        {
          type: 'image',
          src: 'assets/cover-network.svg',
          alt: 'Lines from many small points joining three large ones',
        },
      ],
    },
  },
}

export const cover = defineLayout({
  name: 'cover',
  meta,
  frame: { surface: 'emphasis', footer: false },
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const image = slotImage(ctx, 'image')
    return statement(
      'cover',
      slide,
      html`
        ${image ? html`<img class="verso-cover-image" src="${image.src}" alt="${image.alt ?? ''}" />` : ornament()}
        ${slide.header ? html`<div class="verso-cover-kicker">${inline(slide.header)}</div>` : ''}
        ${titleBlock(slide, 'verso-cover-title')}
        ${flow(slot(ctx, 'body'), ctx, 'verso-cover-body')}
      `,
    )
  },
})
