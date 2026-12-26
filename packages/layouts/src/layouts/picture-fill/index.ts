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
  label: 'Picture fill',
  category: 'Image-driven',
  description:
    'Picture covers the whole slide with a display-size title over a gradient at the bottom.',
  whenToUse:
    'An emotional opener or a big statement, where a photograph and a few words do the work.',
  avoidWhen:
    'There are several sentences to read. Use full-image, whose title leaves room for them.',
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
    { name: 'body', description: 'One short sentence under the title.' },
  ],
  example: {
    id: 'picture-fill',
    header: 'Vision 2028',
    title: 'The quietest hub in Europe is also the fastest',
    layout: 'picture-fill',
    slots: {
      image: [
        {
          type: 'image',
          src: 'https://placehold.co/1920x1080/16324f/2f5578?text=Automated+hub+at+dawn',
          alt: 'Automated hub at dawn with trucks leaving',
        },
      ],
      body: [
        { type: 'text', text: 'Three sites, 11,000 parcels an hour each, no night-time lifting.' },
      ],
    },
  },
}

export const pictureFill = defineLayout({
  name: 'picture-fill',
  meta,
  frame: { surface: 'image', bleed: true, footer: false },
  legacyContent: {
    toSlots: firstOfType('image', 'image', 'body'),
    minBlocks: 1,
    needsImage: true,
  },
  render: (slide, ctx) => {
    const image = slotImage(ctx, 'image')
    return statement(
      'picture-fill',
      slide,
      html`
        ${image ? html`<img class="verso-picture-fill-img" src="${image.src}" alt="${image.alt ?? ''}" />` : ''}
        <div class="verso-picture-fill-overlay">
          ${headerBlock(slide)}
          ${titleBlock(slide, 'verso-picture-fill-title')}
          ${flow(slot(ctx, 'body'), ctx, 'verso-picture-fill-body')}
        </div>
      `,
      { vertical: 'bottom' },
    )
  },
})
