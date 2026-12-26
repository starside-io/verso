import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { renderAll, slot, splitEvenly, withZones } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Split top + bottom',
  category: 'Asymmetric splits',
  description: 'Two full-width panels of equal height stacked one above the other.',
  whenToUse:
    'Two parallel ideas whose content is wide, such as long bullets, or a cause above its effect.',
  avoidWhen: 'The content is narrow enough to sit side by side. Use two-col or compare.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    { name: 'top', description: 'Upper panel: a heading and one or two blocks.', min: 1 },
    { name: 'bottom', description: 'Lower panel, same structure as the upper one.', min: 1 },
  ],
  example: {
    id: 'split-vertical',
    header: 'Service impact',
    title: 'Customers gain a later cut-off and lose nothing on coverage',
    layout: 'split-vertical',
    slots: {
      top: [
        { type: 'heading', level: 3, text: 'What improves' },
        {
          type: 'bullets',
          items: [
            'Order cut-off moves from 18:00 to 22:00 in all regions',
            'One scan at intake makes tracking accurate to the hour',
          ],
        },
      ],
      bottom: [
        { type: 'heading', level: 3, text: 'What stays the same' },
        {
          type: 'bullets',
          items: [
            'Next-day coverage holds at 94% of addresses',
            'Pick-up points and driver routes do not change',
          ],
        },
      ],
    },
  },
}

export const splitVertical = defineLayout({
  name: 'split-vertical',
  meta,
  legacyContent: { toSlots: splitEvenly('top', 'bottom'), minBlocks: 2, multipleOf: 2 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const stack = html`
      <div class="verso-rows">
        <div class="verso-row verso-row-top"><div class="verso-side-content">${renderAll(slot(ctx, 'top'), ctx)}</div></div>
        <div class="verso-row verso-row-bottom"><div class="verso-side-content">${renderAll(slot(ctx, 'bottom'), ctx)}</div></div>
      </div>
    `
    return withZones('layout-split-vertical', slide, z, stack)
  },
})
