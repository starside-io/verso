import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import {
  contentZone,
  firstOfType,
  headerBlock,
  renderAll,
  slot,
  titleBlock,
  titleZone,
} from '../../shared.js'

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
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'middle' })
    const cols = html`
      <div class="verso-cols">
        <div class="verso-image-side"><div class="verso-side-content">${renderAll(slot(ctx, 'image'), ctx)}</div></div>
        <div class="verso-text-side"><div class="verso-side-content">${renderAll(slot(ctx, 'body'), ctx)}</div></div>
      </div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-image-left has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(cols, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-image-left" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${cols}
      </div>
    `
  },
})
