import { type LayoutMeta, defineLayout, html, raw } from '@starside-io/verso-runtime'
import { column, frame, renderAll, renderBlock, slot } from '../../shared.js'

const finding = (header: string, text: string) => ({
  type: 'card',
  header,
  content: [{ type: 'text', text }],
})

const meta: LayoutMeta = {
  label: 'Executive summary',
  category: 'Structured',
  description:
    'A governing statement in large type, numbered findings below it with a bold lead and a supporting line each, and an optional panel on the right for the ask.',
  whenToUse:
    'The slide after the cover of a board deck: the answer in one sentence, the three or four findings that carry it, and what you ask for.',
  avoidWhen:
    'The summary is three or four figures (use kpi-band), or the points are a plain list without an answer above them (use content).',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'statement',
      description:
        'One text block: the whole answer in one or two sentences. It adds the how and the how much to the title and does not repeat it.',
      accepts: ['text'],
      min: 1,
      max: 1,
    },
    {
      name: 'findings',
      description:
        'Three or four cards in the order of the argument: the finding as header, one supporting line with its figure as text. Numbers are added.',
      accepts: ['card'],
      min: 3,
      max: 4,
    },
    {
      name: 'ask',
      description:
        'One card or callout for the panel on the right: the "so what", or the decision asked for. Without it the findings take the full width.',
      accepts: ['card', 'callout', 'panel'],
      max: 1,
    },
  ],
  example: {
    id: 'executive-summary',
    header: 'Executive summary',
    title: 'Three automated hubs would close most of our cost gap',
    layout: 'executive-summary',
    slots: {
      statement: [
        {
          type: 'text',
          text: 'Moving from seven hubs to three cuts the cost of a parcel from **$5.57** to **$4.79** by 2028, for a one-off investment of $19M that is back by March 2028.',
        },
      ],
      findings: [
        finding(
          'Our sites make us expensive, not our transport',
          'Sites and leases explain 70% of the gap of $0.92 per parcel to the sector median.',
        ),
        finding(
          'Three hubs already carry the network',
          'Lyon, Turin and Mainz handle 60% of the volume at about half the site cost.',
        ),
        finding(
          'The Lyon pilot beat all four of its targets',
          'On-time delivery rose to 96.2%, and sorting costs $0.79 per parcel.',
        ),
        finding(
          'The programme pays for itself in under two years',
          'It saves $31M a year from 2028 onwards, $22M of it from closing four sites.',
        ),
      ],
      ask: [
        {
          type: 'card',
          header: 'What we ask for today',
          tone: 'accent',
          content: [
            {
              type: 'text',
              text: 'Release **$11M** for phase one: the Lyon line and two closures.',
            },
            {
              type: 'text',
              text: 'Phase two, $8M, comes back to the board in March 2027 with audited savings.',
            },
          ],
        },
      ],
    },
    source: 'Meridian Parcel cost model, base case, and Lyon pilot data (illustrative)',
  },
}

export const executiveSummary = defineLayout({
  name: 'executive-summary',
  meta,
  legacyContent: {
    // The first text is the statement, cards are findings, and what follows
    // them in another box is the ask.
    toSlots: (blocks) => {
      const pick = (test: (type: string) => boolean) =>
        blocks.flatMap((b, i) => (test(b.type) ? [i] : []))
      return {
        statement: pick((t) => t === 'text').slice(0, 1),
        findings: pick((t) => t === 'card'),
        ask: pick((t) => t === 'callout' || t === 'panel').slice(0, 1),
      }
    },
    minBlocks: 4,
    minBlocksHint: 'a text with the statement and three cards',
  },
  render: (slide, ctx) => {
    const ask = slot(ctx, 'ask')
    return frame(
      'executive-summary',
      slide,
      html`
        <div class="verso-exec-statement">${renderAll(slot(ctx, 'statement'), ctx)}</div>
        <div class="verso-exec-body"${ask.length > 0 ? raw(' data-ask') : ''}>
          <ol class="verso-exec-findings">${slot(ctx, 'findings').map(
            (entry, i) => html`
              <li class="verso-exec-finding">
                <span class="verso-exec-num">${i + 1}</span>
                ${renderBlock(entry, ctx)}
              </li>
            `,
          )}</ol>
          ${ask.length > 0 ? column(ask, ctx, 'verso-aside') : ''}
        </div>
      `,
    )
  },
})
