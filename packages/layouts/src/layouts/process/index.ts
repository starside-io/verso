import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { allInto, renderBlock, slot, withZones } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Process (chevrons)',
  category: 'Flow',
  description: 'Numbered steps running left to right in connected panels.',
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
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'middle' })
    // Horizontal chevrons. Each block becomes one step. Steps are numbered
    // by CSS counter; cards / text blocks render inside the step body.
    const steps = slot(ctx, 'steps').map(
      (entry, i) => html`
      <div class="verso-process-step" data-step="${String(i + 1)}">
        <div class="verso-process-step-num">${String(i + 1)}</div>
        <div class="verso-process-step-body">${renderBlock(entry, ctx)}</div>
      </div>
    `,
    )
    return withZones('layout-process', slide, z, html`<div class="verso-process">${steps}</div>`)
  },
})
