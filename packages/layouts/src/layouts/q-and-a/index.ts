import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { flow, frame, oneEach, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Q & A',
  category: 'Structured',
  description:
    'The question in a filled band, its answer in a tinted one below, each led by a large Q or A.',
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
    title: 'One hub can fail without stopping the network',
    layout: 'q-and-a',
    slots: {
      question: [
        {
          type: 'text',
          text: 'With three hubs instead of seven, does one outage stop deliveries?',
        },
      ],
      answer: [
        {
          type: 'text',
          text: 'No. The other two carry at least 73% of the volume, and contracted carriers take the rest for up to ten days.',
        },
      ],
      support: [
        {
          type: 'chart',
          kind: 'stacked-bar',
          categories: ['Lyon out', 'Turin out', 'Mainz out'],
          series: [
            { name: 'Carried by the other two hubs', values: [73, 80, 82] },
            { name: 'Moved to contracted carriers', values: [27, 20, 18] },
          ],
          unit: '%',
        },
      ],
    },
    source: 'Meridian Parcel simulation on 2028 volume (illustrative)',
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
