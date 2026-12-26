import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { headerBlock } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Title only',
  category: 'Openers / closers',
  description: 'A single title, and optionally a kicker, centred on an otherwise empty slide.',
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
  render: (slide, _ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'center', vertical: 'middle' })
    // Centered title slide. No content area. PowerPoint's "Title Only" master.
    return html`
      <div class="layout-title-only" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${slide.title ? html`<h1 class="verso-title-only-title">${inline(slide.title)}</h1>` : ''}
      </div>
    `
  },
})
