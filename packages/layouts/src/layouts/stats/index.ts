import {
  type LayoutMeta,
  type SlotBlock,
  defineLayout,
  html,
  inline,
  raw,
} from '@starside-io/verso-runtime'
import {
  type HeadingGroup,
  allInto,
  flow,
  frame,
  groupByHeading,
  partCount,
  renderBlock,
  slot,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Stats',
  category: 'Structured',
  description: 'A row of equal tiles, each with one large figure and a short label underneath.',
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
    title: 'The programme pays for itself in less than two years',
    layout: 'stats',
    slots: {
      cells: [
        { type: 'heading', level: 2, text: '$19M' },
        { type: 'text', text: 'one-off investment, $11M of it in phase one' },
        { type: 'heading', level: 2, text: '$31M' },
        { type: 'text', text: 'saved every year from 2028, 14% of logistics cost' },
        { type: 'heading', level: 2, text: '$24M' },
        { type: 'text', text: 'ahead after all costs by the end of 2028, with payback in March' },
      ],
    },
    source: 'Meridian Parcel cost model, base case (illustrative)',
  },
}

export const stats = defineLayout({
  name: 'stats',
  meta,
  legacyContent: { toSlots: allInto('cells'), minBlocks: 1 },
  render: (slide, ctx) => {
    // Containers are one cell each. Otherwise every heading starts a new cell.
    const entries = slot(ctx, 'cells')
    const hasContainers = entries.some((e) => e.block.type === 'card' || e.block.type === 'panel')
    const cells: HeadingGroup[] = hasContainers
      ? entries.map((entry) => ({ body: [entry] }))
      : groupByHeading(entries)
    // Five or six cells take two rows.
    const wide = cells.length > 4
    const parts = hasContainers ? Math.max(1, ...entries.map(({ block }) => partCount(block))) : 2
    return frame(
      'stats',
      slide,
      html`
        <div class="verso-stats verso-level"${wide ? raw(' data-wide') : ''} style="--cells:${wide ? 3 : cells.length};--parts:${parts}">
          ${cells.map((g, i) =>
            hasContainers
              ? renderBlock(entries[i] as SlotBlock, ctx)
              : html`
                <div class="verso-stat">
                  ${g.heading ? html`<div class="verso-stat-number">${inline(g.heading.text)}</div>` : ''}
                  ${flow(g.body, ctx, 'verso-stat-label')}
                </div>
              `,
          )}
        </div>
      `,
      { vertical: 'middle' },
    )
  },
})
