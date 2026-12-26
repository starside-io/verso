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
    title: 'Automation goes live before the first hub closes',
    layout: 'roadmap',
    slots: {
      columns: [
        {
          type: 'card',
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
