import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { firstOfType, flow, slot, slotImage, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Author / contact',
  category: 'Openers / closers',
  description: 'Portrait on the left; role, name and a short biography on the right.',
  whenToUse: 'Introducing one speaker, expert or point of contact.',
  avoidWhen: 'You are introducing a team. Use icon-grid or three-col with one card per person.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'portrait',
      description: 'Portrait photo. A neutral placeholder is drawn when left out.',
      accepts: ['image'],
      max: 1,
    },
    {
      name: 'body',
      description:
        'Biography and contact lines under the name. The slide title is the name, the header the role.',
    },
  ],
  example: {
    id: 'author',
    header: 'Programme lead',
    title: 'Elena Marchetti',
    layout: 'author',
    omit_from_agenda: true,
    slots: {
      portrait: [
        {
          type: 'image',
          src: 'https://placehold.co/800x800/1f3a5f/f4f6f8?text=EM',
          alt: 'Portrait of Elena Marchetti',
        },
      ],
      body: [
        {
          type: 'text',
          text: 'Has led three network consolidations in European parcel delivery, the last one finishing four months early.',
        },
        {
          type: 'bullets',
          items: ['elena.marchetti@example.com', 'Milan, available Tuesday to Thursday'],
        },
      ],
    },
  },
}

export const author = defineLayout({
  name: 'author',
  meta,
  legacyContent: { toSlots: firstOfType('image', 'portrait', 'body') },
  render: (slide, ctx) => {
    const image = slotImage(ctx, 'portrait')
    return statement(
      'author',
      slide,
      html`
        <div class="verso-author-portrait">
          ${
            image
              ? html`<img class="verso-author-img" src="${image.src}" alt="${image.alt ?? ''}" />`
              : html`<div class="verso-author-placeholder"></div>`
          }
        </div>
        <div class="verso-author-info">
          ${slide.header ? html`<div class="verso-author-role">${inline(slide.header)}</div>` : ''}
          ${titleBlock(slide, 'verso-author-name')}
          ${flow(slot(ctx, 'body'), ctx)}
        </div>
      `,
    )
  },
})
