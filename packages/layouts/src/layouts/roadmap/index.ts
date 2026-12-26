import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import type { HeadingBlock } from '@starside-io/verso-schema'
import { allInto, frame, renderBlock, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Roadmap (quarters)',
  category: 'Structured',
  description:
    'Arrow headers running left to right, labelled Q1, Q2, Q3 and so on, with a full-height card of deliverables under each.',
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
    // Every top-level block is one period. A heading names its own column,
    // anything else is labelled Q1, Q2, ... by position.
    const entries = slot(ctx, 'columns')
    const columns = entries.map((entry, i) => {
      const { block } = entry
      const heading = block.type === 'heading' ? (block as HeadingBlock) : undefined
      return html`
        <div class="verso-roadmap-col">
          <div class="verso-roadmap-label">${heading ? inline(heading.text) : `Q${i + 1}`}</div>
          <div class="verso-roadmap-body">${heading ? '' : renderBlock(entry, ctx)}</div>
        </div>
      `
    })
    return frame(
      'roadmap',
      slide,
      html`<div class="verso-roadmap" data-count="${entries.length}">${columns}</div>`,
    )
  },
})
