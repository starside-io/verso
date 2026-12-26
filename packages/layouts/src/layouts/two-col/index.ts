import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import {
  contentZone,
  headerBlock,
  renderAll,
  slot,
  splitEvenly,
  titleBlock,
  titleZone,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Two columns',
  category: 'Core',
  description:
    'Title above two equal columns of free-form blocks, with no divider or column styling.',
  whenToUse:
    'Two related bodies of content with equal weight, such as findings and implications, or text beside a table.',
  avoidWhen:
    'The two sides are alternatives being judged against each other. Use compare, which labels and frames each side.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description: 'Left column, read first. Open with a short heading.',
      min: 1,
    },
    { name: 'right', description: 'Right column. Match the block pattern of the left.', min: 1 },
  ],
  example: {
    id: 'two-col',
    header: 'Diagnostic',
    title: 'Utilisation is low because volume moved and the network did not',
    layout: 'two-col',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'What we found' },
        {
          type: 'bullets',
          items: [
            'Online orders grew from 22% to 61% of volume since 2021',
            'Four hubs still sit next to stores that have closed',
            '37% of parcels cross two hubs before delivery',
          ],
        },
      ],
      right: [
        { type: 'heading', level: 3, text: 'What it means' },
        {
          type: 'bullets',
          items: [
            'Fixed cost per parcel is 1.8 times the sector median',
            'Adding automation to under-used sites will not pay back',
            'Footprint has to change before process does',
          ],
        },
      ],
    },
  },
}

export const twoCol = defineLayout({
  name: 'two-col',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'right'),
    minBlocks: 2,
    minBlocksHint: 'one per column',
    multipleOf: 2,
  },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const cols = html`
      <div class="verso-cols">
        <div class="verso-col"><div class="verso-side-content">${renderAll(slot(ctx, 'left'), ctx)}</div></div>
        <div class="verso-col"><div class="verso-side-content">${renderAll(slot(ctx, 'right'), ctx)}</div></div>
      </div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-two-col has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(cols, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-two-col" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${cols}
      </div>
    `
  },
})
