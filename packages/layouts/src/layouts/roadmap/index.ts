import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { type HeadingBlock, resolveZoneAlign } from '@starside-io/verso-schema'
import { allInto, renderBlock, slot, withZones } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Roadmap (quarters)',
  category: 'Structured',
  description:
    'One column per quarter, labelled Q1, Q2, Q3 and so on, each holding a card of deliverables.',
  whenToUse: 'A plan by quarter where every period contains several deliverables.',
  avoidWhen:
    'Periods are not quarters, since the labels are automatic. Use timeline, which takes any date.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'columns',
      description:
        'One block per quarter in order, normally a card with a theme heading and a bullets list. Three or four fit.',
      min: 2,
    },
  ],
  example: {
    id: 'roadmap',
    header: '2027 delivery plan',
    title: 'Automation goes live before the first hub closes',
    layout: 'roadmap',
    slots: {
      columns: [
        {
          type: 'card',
          tone: 'primary',
          content: [
            { type: 'heading', level: 3, text: 'Prepare' },
            {
              type: 'bullets',
              items: [
                'Lease exits signed',
                'Line-haul tender issued',
                'Lyon line tested at full load',
              ],
            },
          ],
        },
        {
          type: 'card',
          tone: 'primary',
          content: [
            { type: 'heading', level: 3, text: 'Move' },
            {
              type: 'bullets',
              items: [
                'Turin South volume shifted',
                'Dijon volume shifted',
                'Parallel run for eight weeks',
              ],
            },
          ],
        },
        {
          type: 'card',
          tone: 'primary',
          content: [
            { type: 'heading', level: 3, text: 'Close' },
            {
              type: 'bullets',
              items: [
                'Four sites handed back',
                '260 people redeployed',
                'New carrier lanes in service',
              ],
            },
          ],
        },
        {
          type: 'card',
          tone: 'primary',
          content: [
            { type: 'heading', level: 3, text: 'Stabilise' },
            {
              type: 'bullets',
              items: ['Holiday peak on three hubs', 'Savings audited', 'Handover to operations'],
            },
          ],
        },
      ],
    },
  },
}

export const roadmap = defineLayout({
  name: 'roadmap',
  meta,
  legacyContent: { toSlots: allInto('columns'), minBlocks: 2 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    // Quarterly milestone columns. Each top-level block becomes a column
    // (Q1, Q2, Q3, Q4 ... or arbitrary count). Cards inside the column read
    // as milestones for that quarter. Auto-labels each column Q1..Qn from
    // index unless the block is a heading (then heading text wins).
    const entries = slot(ctx, 'columns')
    const columns = entries.map((entry, i) => {
      const b = entry.block
      const label = b.type === 'heading' ? (b as HeadingBlock).text : `Q${i + 1}`
      return html`
        <div class="verso-roadmap-col" data-quarter="${String(i + 1)}">
          <div class="verso-roadmap-label">${label}</div>
          <div class="verso-roadmap-body verso-side-content">${renderBlock(entry, ctx)}</div>
        </div>
      `
    })
    return withZones(
      'layout-roadmap',
      slide,
      z,
      html`<div class="verso-roadmap" data-count="${String(entries.length)}">${columns}</div>`,
    )
  },
})
