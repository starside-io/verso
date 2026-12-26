import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { type HeadingBlock, resolveZoneAlign } from '@starside-io/verso-schema'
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
  label: 'Big number',
  category: 'Structured',
  description: 'One figure in very large type, centred, with a line or two of context under it.',
  whenToUse: 'A single number carries the point and deserves the whole slide.',
  avoidWhen: 'There are two or more figures. Use stats or kpi-band.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'number',
      description:
        'A heading whose text is the figure with its unit, for example "$4.2M" or "37%".',
      accepts: ['heading'],
      min: 1,
      max: 1,
    },
    {
      name: 'body',
      description:
        'What the number measures, the comparison that makes it meaningful, and the source.',
    },
  ],
  example: {
    id: 'big-number',
    header: 'Root cause',
    title: 'More than a third of parcels take a detour',
    layout: 'big-number',
    slots: {
      number: [{ type: 'heading', level: 1, text: '37%' }],
      body: [
        {
          type: 'text',
          text: 'of parcels cross two hubs before delivery, against 9% at the best-run competitor. Source: scan data, January to March 2026.',
        },
      ],
    },
  },
}

export const bigNumber = defineLayout({
  name: 'big-number',
  meta,
  legacyContent: { toSlots: firstOfType('heading', 'number', 'body'), minBlocks: 1 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    const heading = slot(ctx, 'number')[0]?.block as HeadingBlock | undefined
    const body = html`
      ${heading ? html`<div class="verso-big-number">${heading.text}</div>` : ''}
      <div class="verso-big-number-body">${renderAll(slot(ctx, 'body'), ctx)}</div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-big-number has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(body, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-big-number" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${body}
      </div>
    `
  },
})
