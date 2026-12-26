import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, renderAll, resolveAlign, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Closing',
  category: 'Openers / closers',
  description:
    'Centred end slide mirroring the cover: kicker, large closing line, contact details below.',
  whenToUse: 'Last slide: thanks, an invitation to discuss, or a single call to action.',
  avoidWhen: 'You need to list several next steps. Use content or process, then close.',
  usesTitle: true,
  usesHeader: true,
  slots: [{ name: 'body', description: 'Contact details or one follow-up line.' }],
  example: {
    id: 'closing',
    header: 'Thank you',
    title: 'Decision requested: start with Lyon and Turin',
    layout: 'closing',
    omit_from_agenda: true,
    slots: {
      body: [{ type: 'text', text: 'Questions before the vote: network-programme@example.com' }],
    },
  },
}

export const closing = defineLayout({
  name: 'closing',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const { h, v } = resolveAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    return html`
      <div class="layout-closing" data-h="${h}" data-v="${v}">
        ${slide.header ? html`<div class="verso-closing-kicker">${inline(slide.header)}</div>` : ''}
        ${slide.title ? html`<h1 class="verso-closing-title">${inline(slide.title)}</h1>` : ''}
        <div class="verso-closing-body">${renderAll(slot(ctx, 'body'), ctx)}</div>
      </div>
    `
  },
})
