import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { firstOfType, headerBlock, renderAll, resolveAlign, slot, slotImage } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Full image',
  category: 'Core',
  description:
    'Picture covers the whole slide; a normal-size title and body sit over a dark gradient, bottom left by default.',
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
  legacyContent: { toSlots: firstOfType('image', 'image', 'body') },
  render: (slide, ctx) => {
    const { h, v } = resolveAlign(slide.align, { horizontal: 'left', vertical: 'bottom' })
    const image = slotImage(ctx, 'image')
    return html`
      <div class="layout-full-image" data-h="${h}" data-v="${v}">
        ${
          image
            ? html`<img class="verso-full-image-bg" src="${image.src}" alt="${image.alt ?? ''}" />`
            : ''
        }
        <div class="verso-full-image-overlay">
          <div class="verso-stack">
            ${headerBlock(slide)}
            ${slide.title ? html`<h1 class="verso-title">${inline(slide.title)}</h1>` : ''}
            <div class="verso-content">${renderAll(slot(ctx, 'body'), ctx)}</div>
          </div>
        </div>
      </div>
    `
  },
})
