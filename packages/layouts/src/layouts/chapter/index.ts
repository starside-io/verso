import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, flow, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Chapter divider',
  category: 'Openers / closers',
  description:
    'Filled chapter page: numbered kicker, oversized title on the left and an intro paragraph beside it. The fill is the primary color on light themes and the surface color on dark ones.',
  whenToUse:
    'Separating two to four major parts of a long deck, where each part opens with its own summary.',
  avoidWhen: 'Dividers come every few slides. Use section, which is lighter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'Intro paragraph of two or three sentences that previews the chapter.',
    },
  ],
  example: {
    id: 'chapter',
    header: 'Chapter 3',
    title: 'Making the move without missing a delivery',
    layout: 'chapter',
    slots: {
      body: [
        {
          type: 'text',
          text: 'Closing a hub is a customer risk before it is a cost saving. This chapter covers the order of closures, the parallel-run period and the triggers that would pause the programme.',
        },
      ],
    },
  },
}

export const chapter = defineLayout({
  name: 'chapter',
  meta,
  frame: { surface: 'emphasis', footer: false },
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    statement(
      'chapter',
      slide,
      html`
        ${slide.header ? html`<div class="verso-chapter-kicker">${inline(slide.header)}</div>` : ''}
        ${titleBlock(slide, 'verso-chapter-title')}
        ${flow(slot(ctx, 'body'), ctx, 'verso-chapter-body')}
      `,
    ),
})
