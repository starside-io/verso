import { type LayoutMeta, defineLayout, html, inline, raw } from '@starside-io/verso-runtime'
import { allInto, flow, frame, groupByHeading, isProse, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Timeline',
  category: 'Structured',
  description:
    'Horizontal line over the full width with a dot per milestone, and under each dot its date and detail in equal columns. From six milestones on they hang above and below the line in turn.',
  whenToUse: 'Dated milestones in order, past or future, with one line of text each.',
  avoidWhen:
    'A phase holds a list, a gate or a budget (use roadmap), or the steps have no dates (use process).',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'steps',
      description:
        'For each milestone, a heading (the date or name) followed by a short text. Every heading starts a new milestone; three to six fit.',
      min: 1,
    },
  ],
  example: {
    id: 'timeline',
    header: 'Transition plan',
    title: 'Hubs close outside the peak season, and only after the new line runs',
    layout: 'timeline',
    slots: {
      steps: [
        { type: 'heading', level: 3, text: 'June 2026' },
        { type: 'text', text: 'Board approval, works council consultation starts' },
        { type: 'heading', level: 3, text: 'September 2026' },
        { type: 'text', text: 'Sorting line live in Lyon, parallel run begins' },
        { type: 'heading', level: 3, text: 'March 2027' },
        { type: 'text', text: 'Dijon and Novara close after the holiday peak' },
        { type: 'heading', level: 3, text: 'September 2027' },
        { type: 'text', text: 'Ulm and Grenoble close, savings run in full' },
      ],
    },
  },
}

export const timeline = defineLayout({
  name: 'timeline',
  meta,
  legacyContent: { toSlots: allInto('steps') },
  render: (slide, ctx) => {
    const steps = slot(ctx, 'steps')
    const blocks = steps.map((entry) => entry.block)
    const groups = groupByHeading(steps)
    return frame(
      'timeline',
      slide,
      html`
        <ol class="verso-timeline" data-count="${groups.length}"${groups.length > 5 ? raw(' data-alternate') : raw(' data-balance')}${isProse(blocks) ? raw(' data-prose') : ''} style="--steps:${groups.length}">
          ${groups.map(
            (g, i) => html`
              <li class="verso-timeline-step" style="--at:${i + 1}">
                <div class="verso-timeline-dot"></div>
                <div class="verso-timeline-flag">
                  ${g.heading ? html`<h2 class="verso-timeline-label">${inline(g.heading.text)}</h2>` : ''}
                  ${flow(g.body, ctx, 'verso-timeline-body')}
                </div>
              </li>
            `,
          )}
        </ol>
      `,
    )
  },
})
