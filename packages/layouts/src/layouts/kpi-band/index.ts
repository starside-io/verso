import { type LayoutMeta, defineLayout, html, raw } from '@starside-io/verso-runtime'
import { flow, frame, leadFigureChars, partCount, renderAll, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'KPI band',
  category: 'Grids',
  description:
    'Row of metric cards across the top with explanatory content filling the space below. With no more than a sentence below, the figures grow and take the middle of the slide.',
  whenToUse: 'A performance review where the figures need a short reading of what moved them.',
  avoidWhen: 'The numbers speak for themselves. Use stats.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'kpis',
      description:
        'Three to five cards, each with the metric name as header, a level 1 heading for the value and a text for the change.',
      min: 1,
    },
    {
      name: 'body',
      description:
        'What drove the numbers: a heading and a bullets block, a chart, or a single sentence.',
    },
  ],
  example: {
    id: 'kpi-band',
    header: 'Pilot results',
    title: 'The Lyon pilot beat all four targets after ten weeks',
    layout: 'kpi-band',
    slots: {
      kpis: [
        {
          type: 'card',
          header: 'Cost per parcel',
          content: [
            { type: 'heading', level: 1, text: '$4.71' },
            { type: 'text', text: 'down from $5.57' },
          ],
        },
        {
          type: 'card',
          header: 'Throughput',
          content: [
            { type: 'heading', level: 1, text: '10.8K/h' },
            { type: 'text', text: 'target 9.5K/h' },
          ],
        },
        {
          type: 'card',
          header: 'Mis-sorts',
          content: [
            { type: 'heading', level: 1, text: '0.3%' },
            { type: 'text', text: 'down from 1.9%' },
          ],
        },
        {
          type: 'card',
          header: 'On-time',
          content: [
            { type: 'heading', level: 1, text: '96.2%' },
            { type: 'text', text: 'up 2.4 points' },
          ],
        },
      ],
      body: [
        { type: 'heading', level: 2, text: 'What drove the result' },
        {
          type: 'bullets',
          items: [
            'Single-scan intake removed two handling steps from week three',
            'Overtime fell to zero once the morning queue cleared',
            'Mis-sorts are now mostly damaged labels, which the next release handles',
          ],
        },
      ],
    },
  },
}

export const kpiBand = defineLayout({
  name: 'kpi-band',
  meta,
  legacyContent: {
    // The leading run of cards is the KPI row, the rest is supporting content.
    toSlots: (blocks) => {
      const firstOther = blocks.findIndex((b) => b.type !== 'card')
      const split = firstOther === -1 ? blocks.length : firstOther
      const indices = blocks.map((_, i) => i)
      return { kpis: indices.slice(0, split), body: indices.slice(split) }
    },
    minBlocks: 1,
  },
  render: (slide, ctx) => {
    const kpis = slot(ctx, 'kpis')
    const body = slot(ctx, 'body')
    const parts = Math.max(1, ...kpis.map(({ block }) => partCount(block)))
    const chars = Math.max(1, ...kpis.map(({ block }) => leadFigureChars(block)))
    // With only a sentence or two below, the figures carry the slide.
    const hero = body.every(({ block }) => ['text', 'heading', 'callout'].includes(block.type))
    return frame(
      'kpi-band',
      slide,
      html`
        <div class="verso-kpi-row verso-level" style="--cells:${kpis.length};--parts:${parts};--row-chars:${chars}"${hero ? raw(' data-hero') : ''}>${renderAll(kpis, ctx)}</div>
        ${flow(body, ctx, 'verso-kpi-body verso-fill')}
      `,
    )
  },
})
