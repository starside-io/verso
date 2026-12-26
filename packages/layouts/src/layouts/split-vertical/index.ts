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
    header: 'Outlook',
    title: 'Volume keeps growing, and without a change so does the cost gap',
    layout: 'split-vertical',
    slots: {
      top: [
        { type: 'heading', level: 3, text: 'Parcels a year' },
        {
          type: 'chart',
          kind: 'area',
          categories: ['2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028'],
          series: [{ name: 'Parcels', values: [31, 33, 35, 37.5, 40, 40.8, 41.6, 42.5] }],
          unit: 'M',
          forecast_from: '2026',
          growth: [
            { from: '2021', to: '2025' },
            { from: '2025', to: '2028' },
          ],
        },
      ],
      bottom: [
        { type: 'heading', level: 3, text: 'Logistics cost per parcel' },
        {
          type: 'chart',
          kind: 'line',
          categories: ['2021', '2022', '2023', '2024', '2025'],
          series: [
            { name: 'Meridian Parcel', values: [4.71, 4.88, 5.12, 5.35, 5.57] },
            { name: 'Sector median', values: [4.52, 4.55, 4.6, 4.62, 4.65] },
          ],
          unit: { prefix: '$', decimals: 2 },
          highlight: { series: 'Meridian Parcel' },
        },
      ],
    },
    source: 'Meridian Parcel accounts and volume plan; sector benchmark (illustrative)',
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
