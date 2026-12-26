import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, renderAll, resolveAlign, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Section divider',
  category: 'Openers / closers',
  description: 'Left-aligned divider with a small kicker, a large title and one framing line.',
  whenToUse:
    'Marking the start of each part in a deck with several short parts, so the pause stays light.',
  avoidWhen: 'The deck has only two or three major parts that deserve a full stop. Use chapter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'One sentence saying what this part answers, optionally after an accent-bar.',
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
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const { h, v } = resolveAlign(slide.align, { horizontal: 'left', vertical: 'middle' })
    return html`
      <div class="layout-section" data-h="${h}" data-v="${v}">
        ${slide.header ? html`<div class="verso-section-kicker">${inline(slide.header)}</div>` : ''}
        ${slide.title ? html`<h1 class="verso-section-title">${inline(slide.title)}</h1>` : ''}
        <div class="verso-section-body">${renderAll(slot(ctx, 'body'), ctx)}</div>
      </div>
    `
  },
})
