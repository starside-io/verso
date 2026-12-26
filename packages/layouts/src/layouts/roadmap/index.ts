import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import type { HeadingBlock } from '@starside-io/verso-schema'
import { type HeadingGroup, allInto, flow, frame, groupByHeading, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Roadmap (quarters)',
  category: 'Structured',
  description:
    'Arrow headers running left to right, labelled Q1, Q2, Q3 and so on, over full-height lanes of deliverables.',
  whenToUse: 'A plan by quarter or phase where every period contains several deliverables.',
  avoidWhen: 'Every period holds a single event. Use timeline, which sets each date in large type.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'columns',
      description:
        'One block per quarter in order, normally a card with a theme heading and a bullets list. For other period names, put a heading (the label) before the blocks of each period. Three to five fit.',
      min: 2,
    },
  ],
  example: {
    id: 'roadmap',
    header: '2027 delivery plan',
    title: 'Each quarter ends with a gate, and nothing moves in the peak season',
    layout: 'roadmap',
    slots: {
      columns: [
        { type: 'heading', level: 3, text: 'Q1: Close first two' },
        {
          type: 'bullets',
          items: [
            'Dijon and Novara hand back their sites',
            'Staff start in Lyon and Turin',
            'Line-haul tender goes out',
          ],
        },
        { type: 'text', text: '**Gate:** service holds for 30 days' },
        { type: 'heading', level: 3, text: 'Q2: Automate' },
        {
          type: 'bullets',
          items: [
            'Sorting lines installed in Turin and Mainz',
            'Site leads trained on the pilot line',
            'New lanes contracted',
          ],
        },
        { type: 'text', text: '**Gate:** both lines pass a full load test' },
        { type: 'heading', level: 3, text: 'Q3: Close last two' },
        {
          type: 'bullets',
          items: [
            'Ulm and Grenoble shift volume in thirds',
            'Parallel run for eight weeks',
            'Failover contract signed',
          ],
        },
        { type: 'text', text: '**Gate:** no backlog at intake' },
        { type: 'heading', level: 3, text: 'Q4: Run the peak' },
        {
          type: 'bullets',
          items: [
            'Holiday season on three hubs',
            'No changes from October to January',
            'Savings audited by finance',
          ],
        },
        { type: 'text', text: '**Gate:** handover to operations' },
      ],
    },
  },
}

export const roadmap = defineLayout({
  name: 'roadmap',
  meta,
  legacyContent: { toSlots: allInto('columns'), minBlocks: 2 },
  render: (slide, ctx) => {
    // Every top-level block is one period, labelled Q1, Q2, ... by position.
    // When the slot opens with a heading, headings start and name the periods.
    const entries = slot(ctx, 'columns')
    const groups: HeadingGroup[] =
      entries[0]?.block.type === 'heading'
        ? groupByHeading(entries)
        : entries.map(({ block, path }) =>
            block.type === 'heading'
              ? { heading: block as HeadingBlock, body: [] }
              : { body: [{ block, path }] },
          )
    const columns = groups.map(
      (g, i) => html`
        <div class="verso-roadmap-col">
          <h2 class="verso-roadmap-label">${g.heading ? inline(g.heading.text) : `Q${i + 1}`}</h2>
          ${flow(g.body, ctx, 'verso-roadmap-body verso-fill')}
        </div>
      `,
    )
    return frame(
      'roadmap',
      slide,
      html`<div class="verso-roadmap" data-count="${columns.length}">${columns}</div>`,
    )
  },
})
