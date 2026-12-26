import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import {
  type HeadingGroup,
  allInto,
  contentZone,
  groupByHeading,
  headerBlock,
  renderAll,
  slot,
  titleBlock,
  titleZone,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Stats',
  category: 'Structured',
  description: 'A centred row of large figures, each with a short label underneath.',
  whenToUse: 'Two to four headline numbers are the whole message of the slide.',
  avoidWhen:
    'The numbers need explanation below them. Use kpi-band. For a single number use big-number.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'cells',
      description:
        'For each figure, a heading with the number followed by a text label; every heading starts a new cell. Alternatively one card per figure.',
      min: 1,
    },
  ],
  example: {
    id: 'stats',
    header: 'Business case',
    title: 'The programme pays for itself in eight months',
    layout: 'stats',
    slots: {
      cells: [
        { type: 'heading', level: 2, text: '$31M' },
        { type: 'text', text: 'annual run-rate saving from 2028' },
        { type: 'heading', level: 2, text: '$19M' },
        { type: 'text', text: 'one-off investment, 60% in year one' },
        { type: 'heading', level: 2, text: '8 months' },
        { type: 'text', text: 'payback after the second hub closes' },
      ],
    },
  },
}

export const stats = defineLayout({
  name: 'stats',
  meta,
  legacyContent: { toSlots: allInto('cells'), minBlocks: 1 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    // Containers are one cell each. Otherwise every heading starts a new cell.
    const entries = slot(ctx, 'cells')
    const hasContainers = entries.some((e) => e.block.type === 'card' || e.block.type === 'panel')
    const cells: HeadingGroup[] = hasContainers
      ? entries.map((entry) => ({ body: [entry] }))
      : groupByHeading(entries)
    const grid = html`
      <div class="verso-stats" data-count="${cells.length}">
        ${cells.map(
          (g) => html`
            <div class="verso-stat">
              ${g.heading ? html`<div class="verso-stat-number">${g.heading.text}</div>` : ''}
              <div class="verso-stat-label">${renderAll(g.body, ctx)}</div>
            </div>
          `,
        )}
      </div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-stats has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(grid, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-stats" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${grid}
      </div>
    `
  },
})
