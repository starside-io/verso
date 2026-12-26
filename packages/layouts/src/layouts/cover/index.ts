import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, flow, skyline, slot, slotImage, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Cover',
  category: 'Openers / closers',
  description:
    'Filled opening slide in the brand color: large title on the left, a kicker above, a byline under a short accent rule. Rising columns in tints of the brand color fill the right side, or a picture if you give one.',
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
    header: 'Board discussion document',
    title: 'Redesigning the delivery network',
    layout: 'cover',
    omit_from_agenda: true,
    slots: {
      body: [{ type: 'text', text: 'Meridian Parcel, Operating Committee, 14 May 2026' }],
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
        ${image ? html`<img class="verso-cover-image" src="${image.src}" alt="${image.alt ?? ''}" />` : skyline()}
        ${slide.header ? html`<div class="verso-cover-kicker">${inline(slide.header)}</div>` : ''}
        ${titleBlock(slide, 'verso-cover-title')}
        ${flow(slot(ctx, 'body'), ctx, 'verso-cover-body')}
      `,
    )
  },
})
