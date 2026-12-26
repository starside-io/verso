import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { allInto, frame, renderBlock, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Process (steps)',
  category: 'Flow',
  description:
    'Tiles from left to right, each opened by a step number with an arrow to the next, then the action and its detail.',
  whenToUse:
    'A sequence where each step leads to the next and the order matters more than the dates.',
  avoidWhen: 'Steps are tied to dates (use timeline), or the items have no order (use icon-grid).',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'steps',
      description:
        'One block per step in order, normally a card with the action as header and a sentence below. Numbers are added. Three to five fit.',
      min: 2,
    },
  ],
  example: {
    id: 'process',
    header: 'Closure playbook',
    title: 'Every hub closes the same way, in four steps',
    layout: 'process',
    slots: {
      steps: [
        {
          type: 'card',
          header: 'Consult',
          content: [
            { type: 'text', text: 'Agree terms with the works council before giving notice.' },
          ],
        },
        {
          type: 'card',
          header: 'Mirror',
          content: [{ type: 'text', text: 'Run the retained hub in parallel for eight weeks.' }],
        },
        {
          type: 'card',
          header: 'Shift',
          content: [{ type: 'text', text: 'Move volume in thirds, with a week between each.' }],
        },
        {
          type: 'card',
          header: 'Exit',
          content: [{ type: 'text', text: 'Hand back the site once service holds for 30 days.' }],
        },
      ],
    },
  },
}

export const processFlow = defineLayout({
  name: 'process',
  meta,
  legacyContent: { toSlots: allInto('steps'), minBlocks: 2 },
  render: (slide, ctx) => {
    const steps = slot(ctx, 'steps')
    return frame(
      'process',
      slide,
      html`<ol class="verso-process" data-balance data-count="${steps.length}">${steps.map(
        (entry, i) => html`
          <li class="verso-process-step">
            <div class="verso-process-num">${i + 1}</div>
            <div class="verso-process-body">${renderBlock(entry, ctx)}</div>
          </li>
        `,
      )}</ol>`,
    )
  },
})
