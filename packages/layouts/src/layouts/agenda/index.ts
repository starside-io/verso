import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { type BulletsBlock, type HeadingBlock, resolveZoneAlign } from '@starside-io/verso-schema'
import { contentZone, headerBlock, slot, titleBlock, titleZone } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Agenda',
  category: 'Structured',
  description: 'Numbered list of topics that reflows into two or three columns as it grows.',
  whenToUse:
    'Table of contents near the start. Leave the slot out and it builds itself from section markers or slide titles.',
  avoidWhen: 'The list is an argument, not a running order. Use content.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'items',
      description:
        'One bullets block with an item per topic, or one heading per topic. Leave empty to generate from the deck outline.',
      accepts: ['bullets', 'heading'],
    },
  ],
  example: {
    id: 'agenda',
    header: 'Today',
    title: 'Four questions to settle in 60 minutes',
    layout: 'agenda',
    omit_from_agenda: true,
    slots: {
      items: [
        {
          type: 'bullets',
          items: [
            'Why does the current network cost too much?',
            'Which hubs should we keep?',
            'What does the transition look like for customers?',
            'What do we need the board to approve?',
          ],
        },
      ],
    },
  },
}

export const agenda = defineLayout({
  name: 'agenda',
  meta,
  legacyContent: {
    // Bullets win over headings; nothing else is shown.
    toSlots: (blocks) => {
      const bullets = blocks.findIndex((b) => b.type === 'bullets')
      if (bullets >= 0) return { items: [bullets] }
      return { items: blocks.flatMap((b, i) => (b.type === 'heading' ? [i] : [])) }
    },
  },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })

    // 1. Manual `bullets` block always wins (lets the author override the
    //    auto agenda for a specific slide).
    // 2. Else `heading` blocks on this slide (legacy behavior).
    // 3. Else build from the deck outline: prefer section markers if any
    //    exist, otherwise list every path-filtered slide title.
    const blocks = slot(ctx, 'items').map((entry) => entry.block)
    const bullets = blocks.find((b): b is BulletsBlock => b.type === 'bullets')
    const headingItems = blocks
      .filter((b): b is HeadingBlock => b.type === 'heading')
      .map((b) => ({ text: b.text, isSection: false }))

    let items: { text: string; isSection: boolean }[]
    if (bullets) {
      // Items can be plain strings OR { text, icon? }; agenda only needs
      // the text part. Per-item icons aren't rendered in the agenda layout
      // (yet); they're ignored for now.
      items = bullets.items.map((t) => ({
        text: typeof t === 'string' ? t : t.text,
        isSection: false,
      }))
    } else if (headingItems.length > 0) {
      items = headingItems
    } else {
      const outline = ctx.deckOutline ?? []
      const sections = outline.filter((e) => e.kind === 'section')
      items =
        sections.length > 0
          ? sections.map((e) => ({ text: e.title, isSection: true }))
          : outline
              .filter((e) => e.kind === 'slide')
              .map((e) => ({ text: e.title, isSection: false }))
    }

    // Density tier drives column count and font size via CSS attribute.
    // Thresholds tuned for a 1920x1080 deck with the layout's default padding.
    const density = items.length <= 8 ? 'sparse' : items.length <= 20 ? 'medium' : 'dense'

    const list = html`
      <ol class="verso-agenda">
        ${items.map(
          (it) =>
            html`<li class="verso-agenda-item${it.isSection ? ' is-section' : ''}">${it.text}</li>`,
        )}
      </ol>
    `

    if (z.perZone) {
      return html`
        <div class="layout-agenda has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}" data-density="${density}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(list, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }

    return html`
      <div class="layout-agenda" data-h="${z.content.horizontal}" data-v="${z.content.vertical}" data-density="${density}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${list}
      </div>
    `
  },
})
