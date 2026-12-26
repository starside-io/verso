import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import {
  allInto,
  contentZone,
  headerBlock,
  renderAll,
  slot,
  titleBlock,
  titleZone,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Content',
  category: 'Core',
  description: 'Title at the top left, then one full-width column of blocks stacked in order.',
  whenToUse:
    'One line of argument that reads top to bottom: a few bullets, a paragraph with a callout, a code sample.',
  avoidWhen:
    'The material has parallel parts. Use two-col, compare, quad or icon-grid so the structure is visible.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description:
        'Blocks stacked top to bottom across the full width. Two to four blocks read best.',
      min: 1,
    },
  ],
  example: {
    id: 'content',
    header: 'Executive summary',
    title: 'Consolidating to three hubs cuts logistics cost by 14% within 18 months',
    layout: 'content',
    slots: {
      body: [
        {
          type: 'bullets',
          items: [
            'Seven regional hubs run at 58% average utilisation; the three largest have room for the full volume.',
            'Closing four sites removes $31M of fixed cost against a one-off spend of $19M.',
            'Next-day coverage stays at 94% because the retained hubs sit within 600 km of every major customer.',
          ],
        },
        {
          type: 'callout',
          tone: 'info',
          text: 'Decision needed today: approve lease exit talks for the four closing sites.',
        },
      ],
    },
  },
}

export const content = defineLayout({
  name: 'content',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    if (z.perZone) {
      return html`
        <div class="layout-content has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(
            html`<div class="verso-content">${renderAll(slot(ctx, 'body'), ctx)}</div>`,
            z.content.horizontal,
            z.content.vertical,
          )}
        </div>
      `
    }
    return html`
      <div class="layout-content" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        <div class="verso-stack">
          ${headerBlock(slide)}
          ${titleBlock(slide)}
          <div class="verso-content">${renderAll(slot(ctx, 'body'), ctx)}</div>
        </div>
      </div>
    `
  },
})
