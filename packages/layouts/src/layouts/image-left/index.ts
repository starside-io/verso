import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { column, firstOfType, frame, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Image left',
  category: 'Core',
  description: 'Title above two equal halves: a picture on the left, blocks on the right.',
  whenToUse:
    'The picture is the evidence and the text explains it, so the eye should land on the image first.',
  avoidWhen: 'The image is only decoration. Use content or icon-grid instead.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'image',
      description: 'The picture filling the left half. Use a landscape or square crop.',
      accepts: ['image'],
      min: 1,
      max: 1,
    },
    {
      name: 'body',
      description:
        'Supporting blocks in the right half, centred against the image. Up to four bullets.',
    },
  ],
  example: {
    id: 'image-left',
    header: 'Site visit',
    title: 'Manual sorting is the bottleneck in every hub we visited',
    layout: 'image-left',
    slots: {
      image: [
        {
          type: 'image',
          src: 'https://placehold.co/1200x800/1f3a5f/f4f6f8?text=Hub+floor,+06:30+shift',
          alt: 'Workers sorting parcels by hand on the hub floor',
          caption: 'Lyon hub, morning peak, March 2026',
        },
      ],
      body: [
        { type: 'heading', level: 3, text: 'Observed over six shifts' },
        {
          type: 'bullets',
          items: [
            'Each parcel is handled 4.2 times on average',
            'Queues form at the second scan from 06:30 to 08:15',
            'Overtime covers the gap on three days out of five',
          ],
        },
      ],
    },
  },
}

export const imageLeft = defineLayout({
  name: 'image-left',
  meta,
  legacyContent: {
    toSlots: firstOfType('image', 'image', 'body'),
    minBlocks: 1,
    needsImage: true,
  },
  render: (slide, ctx) =>
    frame(
      'image-left',
      slide,
      html`<div class="verso-cols">${column(slot(ctx, 'image'), ctx, 'verso-image-side')}${column(slot(ctx, 'body'), ctx, 'verso-text-side')}</div>`,
      { vertical: 'middle' },
    ),
})
