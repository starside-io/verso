import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import {
  allInto,
  contentZone,
  groupByHeading,
  headerBlock,
  renderAll,
  slot,
  titleBlock,
  titleZone,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Timeline',
  category: 'Structured',
  description:
    'Horizontal line with a dot per milestone, its date or name as the label and details below.',
  whenToUse: 'Dated events or milestones in order, past or future, with a line of text each.',
  avoidWhen:
    'Each period holds a list of deliverables (use roadmap), or steps have no dates (use process).',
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
    title: 'Closures follow the peak season, never overlap it',
    layout: 'timeline',
    slots: {
      steps: [
        { type: 'heading', level: 3, text: 'June 2026' },
        { type: 'text', text: 'Board approval and start of works council consultation' },
        { type: 'heading', level: 3, text: 'September 2026' },
        { type: 'text', text: 'Automated line live in Lyon, parallel run begins' },
        { type: 'heading', level: 3, text: 'February 2027' },
        { type: 'text', text: 'First two hubs close after the holiday peak' },
        { type: 'heading', level: 3, text: 'August 2027' },
        { type: 'text', text: 'Last two hubs close, programme handed to operations' },
      ],
    },
  },
}

export const timeline = defineLayout({
  name: 'timeline',
  meta,
  legacyContent: { toSlots: allInto('steps') },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const groups = groupByHeading(slot(ctx, 'steps'))
    const list = html`
      <ol class="verso-timeline" data-count="${groups.length}">
        ${groups.map(
          (g) => html`
            <li class="verso-timeline-step">
              <div class="verso-timeline-dot"></div>
              ${g.heading ? html`<div class="verso-timeline-label">${g.heading.text}</div>` : ''}
              <div class="verso-timeline-body">${renderAll(g.body, ctx)}</div>
            </li>
          `,
        )}
      </ol>
    `
    if (z.perZone) {
      return html`
        <div class="layout-timeline has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(list, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-timeline" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${list}
      </div>
    `
  },
})
