import {
  type LayoutMeta,
  type RawHtml,
  defineLayout,
  html,
  inline,
  raw,
} from '@starside-io/verso-runtime'
import type { BulletsBlock, HeadingBlock } from '@starside-io/verso-schema'
import { frame, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Agenda',
  category: 'Structured',
  description:
    'Numbered list of topics that reflows into two or three columns as it grows. Set the slide field `agenda_current` (a position from 1, or the id of a section) to emphasize one topic and dim the rest.',
  whenToUse:
    'Table of contents near the start. Leave the slot out and it builds itself from section markers or slide titles. Repeat it between chapters with `agenda_current` as a tracker.',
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
    // 1. Manual `bullets` block always wins (lets the author override the
    //    auto agenda for a specific slide).
    // 2. Else `heading` blocks on this slide (legacy behavior).
    // 3. Else build from the deck outline: prefer section markers if any
    //    exist, otherwise list every path-filtered slide title.
    const blocks = slot(ctx, 'items').map((entry) => entry.block)
    const bullets = blocks.find((b): b is BulletsBlock => b.type === 'bullets')
    const headingItems = blocks
      .filter((b): b is HeadingBlock => b.type === 'heading')
      .map((b) => ({ text: inline(b.text), isSection: false }))

    let items: { text: RawHtml | string; isSection: boolean; id?: string }[]
    if (bullets) {
      // Items can be plain strings OR { text, icon? }; agenda only needs
      // the text part. Per-item icons aren't rendered in the agenda layout
      // (yet); they're ignored for now.
      items = bullets.items.map((t) => ({
        text: inline(typeof t === 'string' ? t : t.text),
        isSection: false,
      }))
    } else if (headingItems.length > 0) {
      items = headingItems
    } else {
      const outline = ctx.deckOutline ?? []
      const sections = outline.filter((e) => e.kind === 'section')
      items =
        sections.length > 0
          ? sections.map((e) => ({ text: e.title, isSection: true, id: e.id }))
          : outline
              .filter((e) => e.kind === 'slide')
              .map((e) => ({ text: e.title, isSection: false, id: e.id }))
    }

    const { agenda_current: current } = slide
    // An id names an entry of the outline. Anything else is a position.
    const byId = items.findIndex((it) => it.id !== undefined && it.id === current)
    const active = byId >= 0 ? byId : Number(current) - 1
    const tracking = items[active] !== undefined

    const cols = items.length <= 8 ? 1 : items.length <= 20 ? 2 : 3
    const rows = Math.ceil(items.length / cols)
    return frame(
      'agenda',
      slide,
      html`
        <ol class="verso-agenda" data-cols="${cols}"${tracking ? raw(' data-tracking') : ''} style="--rows:${rows}">
          ${items.map(
            (it, i) =>
              html`<li class="verso-agenda-item${it.isSection ? ' is-section' : ''}${i === active ? ' is-current' : ''}"${i === active ? raw(' aria-current="step"') : ''}><span>${it.text}</span></li>`,
          )}
        </ol>
      `,
      { groupable: true },
    )
  },
})
