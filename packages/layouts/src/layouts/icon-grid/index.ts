import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { allInto, renderBlock, slot, withZones } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Icon grid',
  category: 'Grids',
  description:
    'Even grid of small tiles, each led by an icon; columns adapt to the number of tiles.',
  whenToUse: 'Three to eight short, parallel items such as capabilities, features or team members.',
  avoidWhen: 'Each item needs a paragraph. Use quad for four or three-col for three.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'cells',
      description:
        'One card per item with an icon, a short header and a single sentence. Six fill the slide well.',
      min: 3,
    },
  ],
  example: {
    id: 'icon-grid',
    header: 'Capabilities',
    title: 'Six capabilities the retained hubs gain with the new line',
    layout: 'icon-grid',
    slots: {
      cells: [
        {
          type: 'card',
          header: 'Single scan',
          icon: 'barcode',
          content: [{ type: 'text', text: 'Parcels are identified once, at intake.' }],
        },
        {
          type: 'card',
          header: 'Live tracking',
          icon: 'map-pin',
          content: [{ type: 'text', text: 'Position accurate to the hour, end to end.' }],
        },
        {
          type: 'card',
          header: 'Late cut-off',
          icon: 'clock',
          content: [{ type: 'text', text: 'Orders accepted until 22:00 every day.' }],
        },
        {
          type: 'card',
          header: 'Safer lifting',
          icon: 'shield-check',
          content: [{ type: 'text', text: 'No manual handling above 15 kg.' }],
        },
        {
          type: 'card',
          header: 'Lower energy',
          icon: 'leaf',
          content: [{ type: 'text', text: '31% less power per parcel sorted.' }],
        },
        {
          type: 'card',
          header: 'Peak headroom',
          icon: 'trend-up',
          content: [{ type: 'text', text: 'Room for 25% more volume at peak.' }],
        },
      ],
    },
  },
}

export const iconGrid = defineLayout({
  name: 'icon-grid',
  meta,
  legacyContent: { toSlots: allInto('cells'), minBlocks: 3 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    // Renders any block. Cells size to content; CSS Grid auto-flow handles 2x2,
    // 3x2, or 4x2 depending on count. Best with card or icon blocks.
    const entries = slot(ctx, 'cells')
    const cells = entries.map(
      (entry) => html`
      <div class="verso-icon-grid-cell"><div class="verso-side-content">${renderBlock(entry, ctx)}</div></div>
    `,
    )
    return withZones(
      'layout-icon-grid',
      slide,
      z,
      html`<div class="verso-icon-grid" data-count="${String(entries.length)}">${cells}</div>`,
    )
  },
})
