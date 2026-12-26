import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import type { HeadingBlock } from '@starside-io/verso-schema'
import { flow, frame, slot, splitEvenly } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Split top + bottom',
  category: 'Asymmetric splits',
  description:
    'Two full-width rows of equal height, one above the other, each labelled by its heading on the left.',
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
    const row = (name: string) => {
      const entries = slot(ctx, name)
      const first = entries[0]?.block
      const label = first?.type === 'heading' ? (first as HeadingBlock) : undefined
      return html`
        <div class="verso-row">
          ${label ? html`<h2 class="verso-heading verso-row-label">${inline(label.text)}</h2>` : ''}
          ${flow(label ? entries.slice(1) : entries, ctx, 'verso-fill')}
        </div>
      `
    }
    return frame(
      'split-vertical',
      slide,
      html`<div class="verso-rows">${row('top')}${row('bottom')}</div>`,
    )
  },
})
