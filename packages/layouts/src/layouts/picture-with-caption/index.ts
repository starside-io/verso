import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { column, firstOfType, frame, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Picture with caption',
  category: 'Image-driven',
  description:
    'Large picture on the left (about 60%) with a caption column in prominent type on the right.',
  whenToUse:
    'A product shot, map or screenshot that the audience studies while reading a paragraph about it.',
  avoidWhen: 'The text is a bullet list of equal weight to the picture. Use image-left.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'image',
      description: 'The picture to study. Landscape, around 4:3.',
      accepts: ['image'],
      min: 1,
      max: 1,
    },
    {
      name: 'caption',
      description: 'A heading and one paragraph telling the reader what to notice.',
      min: 1,
    },
  ],
  example: {
    id: 'picture-with-caption',
    header: 'Network map',
    title: 'Three hubs reach every major customer overnight',
    layout: 'picture-with-caption',
    slots: {
      image: [
        {
          type: 'image',
          src: 'https://placehold.co/1200x900/2b5a86/f4f6f8?text=Map:+three+hubs,+600+km+reach',
          alt: 'Map of Europe with 600 km circles around Lyon, Turin and Mainz',
        },
      ],
      caption: [
        { type: 'heading', level: 2, text: 'Overlap is the point' },
        {
          type: 'text',
          text: 'The circles overlap across northern Italy and southern Germany, where 46% of volume lands. Either hub can serve that area if the other one stops.',
        },
      ],
    },
  },
}

export const pictureWithCaption = defineLayout({
  name: 'picture-with-caption',
  meta,
  legacyContent: {
    toSlots: firstOfType('image', 'image', 'caption'),
    minBlocks: 2,
    needsImage: true,
  },
  render: (slide, ctx) =>
    frame(
      'picture-with-caption',
      slide,
      html`<div class="verso-cols">${column(slot(ctx, 'image'), ctx, 'verso-image-side')}${column(slot(ctx, 'caption'), ctx, 'verso-caption-side')}</div>`,
      { vertical: 'middle' },
    ),
})
