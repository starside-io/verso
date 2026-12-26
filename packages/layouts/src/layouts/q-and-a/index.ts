import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { flow, frame, oneEach, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Q & A',
  category: 'Structured',
  description:
    'The question in large type in a filled band, its answer below it on the page, each led by a large Q or A.',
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
    const row = (name: string, marker: string) => {
      const entries = slot(ctx, name)
      return entries.length > 0
        ? html`<div class="verso-qa-row verso-qa-${name}"><span class="verso-qa-marker">${marker}</span>${flow(entries, ctx, 'verso-qa-body')}</div>`
        : ''
    }
    return frame(
      'q-and-a',
      slide,
      html`
        <div class="verso-qa">
          ${row('question', 'Q')}
          ${row('answer', 'A')}
          ${flow(slot(ctx, 'support'), ctx, 'verso-qa-support verso-fill')}
        </div>
      `,
    )
  },
})
