import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { allInto, flow, slot, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Closing',
  category: 'Openers / closers',
  description:
    'End slide on the plain page color: kicker, large closing line on the left, contact details under a full-width rule.',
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
  frame: { footer: false },
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) =>
    statement(
      'closing',
      slide,
      html`
        ${slide.header ? html`<div class="verso-closing-kicker">${inline(slide.header)}</div>` : ''}
        ${titleBlock(slide, 'verso-closing-title')}
        ${flow(slot(ctx, 'body'), ctx, 'verso-closing-body')}
      `,
    ),
})
