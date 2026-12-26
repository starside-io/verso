import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { flow, frame, oneEach, slot } from '../../shared.js'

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
    title: 'Strong reach and loyal clients are held back by an ageing network',
    layout: 'swot',
    slots: {
      strengths: [
        {
          type: 'bullets',
          items: [
            'Next-day delivery to almost every address',
            'Top five clients have stayed for eight years',
            'Room to expand at three sites',
          ],
        },
      ],
      weaknesses: [
        {
          type: 'bullets',
          items: [
            'Seven hubs do the work of four',
            'Unit cost a fifth above the sector median',
            'Sorting still done by hand',
          ],
        },
      ],
      opportunities: [
        {
          type: 'bullets',
          items: [
            'Retailers ask for a later cut-off',
            'Two rivals are leaving southern Europe',
            'Leases end within 18 months',
          ],
        },
      ],
      threats: [
        {
          type: 'bullets',
          items: [
            'Largest client is testing its own fleet',
            'Warehouse wages rise faster than prices',
            'Consultation could delay the first closure',
          ],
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
    // Trailing empty quadrants are dropped; an empty one before a filled one is
    // kept so the labels stay in their corners.
    const quadrants = LABELS.map((label) => ({ label, entries: slot(ctx, label.toLowerCase()) }))
    const count = quadrants.reduce((n, q, i) => (q.entries.length > 0 ? i + 1 : n), 0)
    const cells = quadrants.slice(0, count).map(
      ({ label, entries }) => html`
        <div class="verso-tile verso-swot-cell" data-quadrant="${label.toLowerCase()}">
          <div class="verso-swot-label">${label}</div>
          ${flow(entries, ctx, 'verso-fill')}
        </div>
      `,
    )
    return frame(
      'swot',
      slide,
      html`<div class="verso-tiles verso-swot" data-balance data-count="${count}">${cells}</div>`,
    )
  },
})
