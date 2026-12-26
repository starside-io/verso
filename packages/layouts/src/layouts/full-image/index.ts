import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import {
  firstOfType,
  flow,
  headerBlock,
  slot,
  slotImage,
  statement,
  titleBlock,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Full image',
  category: 'Core',
  description:
    'Picture covers the whole slide; the title and body sit on a solid panel in one corner, bottom left by default.',
  whenToUse:
    'A photo or screenshot sets the scene and still needs a sentence or two of explanation on top.',
  avoidWhen:
    'The title should dominate the picture. Use picture-fill, which sets it at display size.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'image',
      description: 'Background picture, cropped to fill 16:9. Its caption is not shown.',
      accepts: ['image'],
      min: 1,
      max: 1,
    },
    { name: 'body', description: 'One or two short blocks under the title.' },
  ],
  example: {
    id: 'full-image',
    header: 'Customer promise',
    title: 'Every order placed before 22:00 arrives the next day',
    layout: 'full-image',
    slots: {
      image: [
        {
          type: 'image',
          src: 'https://placehold.co/1920x1080/24425f/3d6186?text=Night+shift+loading+bay',
          alt: 'Loading bay at night with vans being filled',
        },
      ],
      body: [
        {
          type: 'text',
          text: 'The later cut-off is worth 3.1 points of conversion in the two pilot regions.',
        },
      ],
    },
  },
}

export const fullImage = defineLayout({
  name: 'full-image',
  meta,
  frame: { surface: 'image', bleed: true, footer: false },
  legacyContent: { toSlots: firstOfType('image', 'image', 'body') },
  render: (slide, ctx) => {
    const image = slotImage(ctx, 'image')
    return statement(
      'full-image',
      slide,
      html`
        ${image ? html`<img class="verso-full-image-bg" src="${image.src}" alt="${image.alt ?? ''}" />` : ''}
        <div class="verso-full-image-overlay">
          <div class="verso-full-image-text">
            ${headerBlock(slide)}
            ${titleBlock(slide)}
            ${flow(slot(ctx, 'body'), ctx)}
          </div>
        </div>
      `,
      { vertical: 'bottom' },
    )
  },
})
