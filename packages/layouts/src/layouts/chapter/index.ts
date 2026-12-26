import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { allInto, renderAll, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Chapter divider',
  category: 'Openers / closers',
  description:
    'Book-style chapter page: prominent numbered kicker, oversized title, and room for an intro paragraph.',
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
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'middle' })
    // Book-style chapter divider, heavier than section. Big chapter number /
    // kicker, oversized title, optional intro paragraph.
    const body = html`<div class="verso-chapter-body">${renderAll(slot(ctx, 'body'), ctx)}</div>`
    return html`
      <div class="layout-chapter" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${slide.header ? html`<div class="verso-chapter-kicker">${inline(slide.header)}</div>` : ''}
        ${slide.title ? html`<h1 class="verso-chapter-title">${inline(slide.title)}</h1>` : ''}
        ${body}
      </div>
    `
  },
})
