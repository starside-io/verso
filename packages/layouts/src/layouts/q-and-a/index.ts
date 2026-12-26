import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { oneEach, renderAll, slot, withZones } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Q & A',
  category: 'Structured',
  description: 'A question and its answer, each on its own row behind a round Q or A marker.',
  whenToUse: 'Tackling one objection or frequent question head-on.',
  avoidWhen: 'You have a list of questions. Use two-col, or one slide per question.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'question',
      description: 'The question in one sentence, as a text block.',
      min: 1,
      max: 1,
    },
    { name: 'answer', description: 'The direct answer in one to three sentences.', min: 1 },
    {
      name: 'support',
      description: 'Evidence below the answer, such as bullets or a callout.',
    },
  ],
  example: {
    id: 'q-and-a',
    header: 'Anticipated question',
    title: 'What happens if a retained hub goes down?',
    layout: 'q-and-a',
    slots: {
      question: [
        {
          type: 'text',
          text: 'With three hubs instead of seven, does one outage stop the network?',
        },
      ],
      answer: [
        {
          type: 'text',
          text: 'No. Any two hubs can carry 91% of peak volume for ten days, and the rest moves to contracted carrier capacity.',
        },
      ],
      support: [
        {
          type: 'bullets',
          items: [
            'Tested in a simulation of the 2025 holiday peak',
            'Failover contract costs $0.6M a year and is in the business case',
          ],
        },
      ],
    },
  },
}

export const qAndA = defineLayout({
  name: 'q-and-a',
  meta,
  legacyContent: { toSlots: oneEach(['question', 'answer'], 'support'), minBlocks: 2 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const question = slot(ctx, 'question')
    const answer = slot(ctx, 'answer')
    const support = slot(ctx, 'support')
    const body = html`
      <div class="verso-qa">
        ${question.length > 0 ? html`<div class="verso-qa-row verso-qa-q"><span class="verso-qa-marker">Q</span><div class="verso-qa-body">${renderAll(question, ctx)}</div></div>` : ''}
        ${answer.length > 0 ? html`<div class="verso-qa-row verso-qa-a"><span class="verso-qa-marker">A</span><div class="verso-qa-body">${renderAll(answer, ctx)}</div></div>` : ''}
        ${support.length > 0 ? html`<div class="verso-qa-after">${renderAll(support, ctx)}</div>` : ''}
      </div>
    `
    return withZones('layout-q-and-a', slide, z, body)
  },
})
