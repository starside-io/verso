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
    title: 'Every site we close is within 300 km of one we keep',
    layout: 'picture-with-caption',
    slots: {
      image: [
        {
          type: 'image',
          src: 'assets/network-map.svg',
          alt: 'Map of seven hubs with a 300 km circle around Lyon, Turin and Mainz',
        },
      ],
      caption: [
        { type: 'heading', level: 2, text: 'Overlap is the point' },
        {
          type: 'text',
          text: 'The circles around Lyon and Turin overlap where most of the volume lands. If one hub stops, the other can serve the area the same night.',
        },
        {
          type: 'text',
          text: 'Mainz stands more on its own, which is why the failover contract starts there.',
        },
      ],
    },
    source: 'Meridian Parcel network model (illustrative)',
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
