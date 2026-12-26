import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { allInto, contentZone, headerBlock, renderAll, slot, titleZone } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Hero',
  category: 'Core',
  description:
    'Oversized title centred on the slide with a short supporting body under it, no image.',
  whenToUse:
    'The one claim the audience should remember, stated in the middle of the deck with a line of support.',
  avoidWhen: 'It is the opening slide or a divider. Use cover, section or chapter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'One or two short text blocks under the title.',
    },
  ],
  example: {
    id: 'hero',
    header: 'The core idea',
    title: 'Fewer hubs, faster parcels',
    layout: 'hero',
    slots: {
      body: [
        {
          type: 'text',
          text: 'A smaller, automated network delivers to more customers next day, at 14% lower cost.',
        },
      ],
    },
  },
}

export const hero = defineLayout({
  name: 'hero',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    if (z.perZone) {
      return html`
        <div class="layout-hero has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical, 'verso-hero-title')}
          ${contentZone(
            html`<div class="verso-hero-body">${renderAll(slot(ctx, 'body'), ctx)}</div>`,
            z.content.horizontal,
            z.content.vertical,
          )}
        </div>
      `
    }
    return html`
      <div class="layout-hero" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        <div class="verso-stack">
          ${headerBlock(slide)}
          ${slide.title ? html`<h1 class="verso-hero-title">${inline(slide.title)}</h1>` : ''}
          <div class="verso-hero-body">${renderAll(slot(ctx, 'body'), ctx)}</div>
        </div>
      </div>
    `
  },
})
