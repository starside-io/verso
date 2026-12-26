import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, renderAll, resolveAlign, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Cover',
  category: 'Openers / closers',
  description: 'Deck title in the largest type, centred, with a kicker above and a byline below.',
  whenToUse: 'First slide of the deck: what this is, for whom, and when.',
  avoidWhen: 'You are opening a part inside the deck. Use section or chapter.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'Byline: audience, date or presenter, in one or two text blocks.',
    },
  ],
  example: {
    id: 'cover',
    header: 'Board discussion document',
    title: 'Redesigning the delivery network',
    layout: 'cover',
    omit_from_agenda: true,
    slots: {
      body: [{ type: 'text', text: 'Meridian Parcel, Operating Committee, 14 May 2026' }],
    },
  },
}

export const cover = defineLayout({
  name: 'cover',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const { h, v } = resolveAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    return html`
      <div class="layout-cover" data-h="${h}" data-v="${v}">
        ${slide.header ? html`<div class="verso-cover-kicker">${inline(slide.header)}</div>` : ''}
        ${slide.title ? html`<h1 class="verso-cover-title">${inline(slide.title)}</h1>` : ''}
        <div class="verso-cover-body">${renderAll(slot(ctx, 'body'), ctx)}</div>
      </div>
    `
  },
})
