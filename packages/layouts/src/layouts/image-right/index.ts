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
  label: 'Image right',
  category: 'Core',
  description: 'Title above two equal halves: blocks on the left, a picture on the right.',
  whenToUse:
    'The argument comes first and the picture backs it up, or to alternate sides with image-left across a run of slides.',
  avoidWhen: 'The picture needs a long caption next to it. Use picture-with-caption.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'image',
      description: 'The picture filling the right half. Use a landscape or square crop.',
      accepts: ['image'],
      min: 1,
      max: 1,
    },
    {
      name: 'body',
      description:
        'Supporting blocks in the left half, centred against the image. Up to four bullets.',
    },
  ],
  example: {
    id: 'image-right',
    header: 'Target state',
    title: 'One automated line replaces three manual sorting stages',
    layout: 'image-right',
    slots: {
      image: [
        {
          type: 'image',
          src: 'https://placehold.co/1200x800/2b5a86/f4f6f8?text=Automated+sortation+line',
          alt: 'Automated sortation line with parcels on a conveyor',
        },
      ],
      body: [
        { type: 'heading', level: 3, text: 'What changes on the floor' },
        {
          type: 'bullets',
          items: [
            'One scan at intake instead of four along the route',
            'Capacity of 11,000 parcels an hour, up from 4,500',
            'Teams move from lifting to exception handling',
          ],
        },
      ],
    },
  },
}

export const imageRight = defineLayout({
  name: 'image-right',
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
        <div class="verso-text-side"><div class="verso-side-content">${renderAll(slot(ctx, 'body'), ctx)}</div></div>
        <div class="verso-image-side"><div class="verso-side-content">${renderAll(slot(ctx, 'image'), ctx)}</div></div>
      </div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-image-right has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(cols, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-image-right" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${cols}
      </div>
    `
  },
})
