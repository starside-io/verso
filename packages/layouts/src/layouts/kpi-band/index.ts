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
    title: 'The Lyon pilot beat all four of its targets after ten weeks',
    layout: 'kpi-band',
    slots: {
      kpis: [
        {
          type: 'card',
          header: 'Sorting cost',
          content: [
            { type: 'heading', level: 1, text: '$0.79' },
            { type: 'text', text: 'per parcel, target $0.81' },
          ],
        },
        {
          type: 'card',
          header: 'Throughput',
          content: [
            { type: 'heading', level: 1, text: '10.8K' },
            { type: 'text', text: 'parcels an hour, target 9.5K' },
          ],
        },
        {
          type: 'card',
          header: 'Sorted wrongly',
          content: [
            { type: 'heading', level: 1, text: '0.3%' },
            { type: 'text', text: 'of parcels, target 0.5%' },
          ],
        },
        {
          type: 'card',
          header: 'On time',
          content: [
            { type: 'heading', level: 1, text: '96.2%' },
            { type: 'text', text: 'of deliveries, target 95%' },
          ],
        },
      ],
      body: [
        { type: 'heading', level: 2, text: 'On-time delivery by week of the pilot' },
        {
          type: 'chart',
          kind: 'line',
          categories: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
          series: [
            {
              name: 'Lyon pilot',
              values: [93.8, 93.5, 94.1, 94.6, 95, 95.3, 95.4, 95.8, 96, 96.2],
            },
            {
              name: 'Other hubs',
              values: [93.6, 93.7, 93.4, 93.6, 93.5, 93.7, 93.4, 93.6, 93.5, 93.6],
            },
          ],
          unit: '%',
          highlight: { series: 'Lyon pilot' },
          reference_lines: [{ value: 95, label: 'Target' }],
          annotations: [{ category: '7', text: 'Morning queue is gone' }],
        },
      ],
    },
    source: 'Meridian Parcel operations data, weeks 5 to 14 of 2026 (illustrative)',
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
        <div class="verso-kpi-row verso-level" style="--cells:${kpis.length};--parts:${parts};--row-chars:${chars}"${hero ? raw(body.length > 0 ? ' data-hero' : ' data-hero data-band') : ''}>${renderAll(kpis, ctx)}</div>
        ${flow(body, ctx, 'verso-kpi-body verso-fill')}
      `,
    )
  },
})
