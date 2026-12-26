import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { headerBlock, statement, titleBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Title only',
  category: 'Openers / closers',
  description:
    'A single large title, and optionally a kicker, left aligned at mid height on an otherwise empty slide.',
  whenToUse:
    'A deliberate pause: a question put to the room, or a one-line statement you talk over.',
  avoidWhen: 'You have any supporting content. This layout shows no blocks; use hero.',
  usesTitle: true,
  usesHeader: true,
  slots: [],
  example: {
    id: 'title-only',
    header: 'For discussion',
    title: 'What would have to be true for us to close four hubs in 2027?',
    layout: 'title-only',
  },
}

export const titleOnly = defineLayout({
  name: 'title-only',
  meta,
  legacyContent: { toSlots: () => ({}) },
  render: (slide) =>
    statement(
      'title-only',
      slide,
      html`${headerBlock(slide)}${titleBlock(slide, 'verso-title-only-title')}`,
    ),
})
