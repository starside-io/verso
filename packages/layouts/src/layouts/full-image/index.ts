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
    title: 'Order by 22:00, open the box tomorrow',
    layout: 'full-image',
    slots: {
      image: [
        {
          type: 'image',
          src: 'assets/loading-bay.svg',
          alt: 'Vans leaving a lit loading bay at night',
        },
      ],
      body: [
        { type: 'text', text: 'A cut-off four hours later than today, in every region we serve.' },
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
