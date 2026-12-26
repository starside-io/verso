import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, flow, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Section divider',
  category: 'Openers / closers',
  description:
    'Divider with a band of brand color down the left edge, a large title and one framing line.',
  whenToUse:
    'Marking the start of each part in a deck with several short parts, so the pause stays light.',
  avoidWhen: 'The deck has only two or three major parts that deserve a full stop. Use chapter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'One sentence saying what this part answers. An accent rule is drawn above it.',
    },
  ],
  example: {
    id: 'section',
    header: 'Part 2',
    title: 'Where the savings come from',
    layout: 'section',
    slots: {
      body: [
        { type: 'accent-bar', tone: 'accent', size: 'thick' },
        { type: 'text', text: 'Three levers, sized and ranked by how soon they pay back.' },
      ],
    },
  },
}

export const section = defineLayout({
  name: 'section',
  meta,
  frame: { footer: false },
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    statement(
      'section',
      slide,
      html`
        ${slide.header ? html`<div class="verso-section-kicker">${inline(slide.header)}</div>` : ''}
        ${titleBlock(slide, 'verso-section-title')}
        ${flow(slot(ctx, 'body'), ctx, 'verso-section-body')}
      `,
    ),
})
