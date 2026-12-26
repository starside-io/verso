import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { oneEach, renderAll, slot, withZones } from '../../shared.js'

const LABELS = ['Strengths', 'Weaknesses', 'Opportunities', 'Threats']

const meta: LayoutMeta = {
  label: 'SWOT',
  category: 'Grids',
  description:
    'Two by two grid with fixed labels: strengths and weaknesses on top, opportunities and threats below.',
  whenToUse: 'A SWOT analysis of a company, product or option.',
  avoidWhen: 'The four boxes mean something else. Use quad, which has no built-in labels.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'strengths',
      description: 'Internal advantages. One bullets block, two to four items.',
      min: 1,
    },
    {
      name: 'weaknesses',
      description: 'Internal gaps. One bullets block, two to four items.',
      min: 1,
    },
    {
      name: 'opportunities',
      description: 'External openings. One bullets block, two to four items.',
      min: 1,
    },
    {
      name: 'threats',
      description: 'External risks. One bullets block, two to four items.',
      min: 1,
    },
  ],
  example: {
    id: 'swot',
    header: 'Strategic position',
    title: 'Strong reach and loyal clients, held back by an ageing network',
    layout: 'swot',
    slots: {
      strengths: [
        {
          type: 'bullets',
          items: ['94% next-day coverage', 'Top five clients retained for eight years or more'],
        },
      ],
      weaknesses: [
        {
          type: 'bullets',
          items: ['58% average hub utilisation', 'Unit cost 20% above the sector median'],
        },
      ],
      opportunities: [
        {
          type: 'bullets',
          items: ['Retailers want a 22:00 cut-off', 'Two rivals are leaving southern Europe'],
        },
      ],
      threats: [
        {
          type: 'bullets',
          items: ['Largest client is piloting its own fleet', 'Warehouse wages up 7% a year'],
        },
      ],
    },
  },
}

export const swot = defineLayout({
  name: 'swot',
  meta,
  legacyContent: {
    toSlots: oneEach(['strengths', 'weaknesses', 'opportunities', 'threats']),
    minBlocks: 4,
  },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    // 2x2 grid with fixed quadrant labels at the top of each cell. Trailing
    // empty quadrants are dropped; an empty one before a filled one is kept so
    // the labels stay in their corners.
    const quadrants = LABELS.map((label) => ({ label, entries: slot(ctx, label.toLowerCase()) }))
    const count = quadrants.reduce((n, q, i) => (q.entries.length > 0 ? i + 1 : n), 0)
    const cells = quadrants.slice(0, count).map(
      ({ label, entries }) => html`
      <div class="verso-swot-cell" data-quadrant="${label.toLowerCase()}">
        <div class="verso-swot-label">${label}</div>
        <div class="verso-side-content">${renderAll(entries, ctx)}</div>
      </div>
    `,
    )
    return withZones('layout-swot', slide, z, html`<div class="verso-swot">${cells}</div>`)
  },
})
