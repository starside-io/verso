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
    header: 'Site visits',
    title: 'Manual sorting is the bottleneck in every hub we visited',
    layout: 'image-left',
    slots: {
      image: [
        {
          type: 'image',
          src: 'assets/hub-floor.svg',
          alt: 'Three workers sorting parcels by hand in front of full racks',
          caption: 'Morning shift, as observed in all seven hubs',
        },
      ],
      body: [
        { type: 'heading', level: 3, text: 'Observed over six shifts' },
        {
          type: 'bullets',
          items: [
            'Every parcel is lifted, scanned and put down again four times before it leaves the building',
            'Queues form at the second scan each morning and hold back the first trucks',
            'Overtime covers the gap on most days, so the delay never shows in the service report',
          ],
        },
      ],
    },
    source: 'Meridian Parcel site visits, February and March 2026 (illustrative)',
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
