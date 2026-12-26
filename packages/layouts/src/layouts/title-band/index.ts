import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { allInto, contentZone, headerBlock, renderAll, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Title band',
  category: 'Special',
  description:
    'Full-width coloured band holding the title, with a single column of blocks beneath it.',
  whenToUse:
    'A content slide that should stand out in the run, such as a key recommendation or a summary.',
  avoidWhen:
    'Every slide would get one. Use content as the default and keep the band for emphasis.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'body',
      description: 'Blocks stacked under the band. Two to four blocks read best.',
      min: 1,
    },
  ],
  example: {
    id: 'title-band',
    header: 'Recommendation',
    title: 'Approve the three-hub network and release $11M for phase one',
    layout: 'title-band',
    slots: {
      body: [
        {
          type: 'text',
          text: 'Phase one covers the Lyon line, consultation, and the first two closures. Phase two returns to the board in March 2027.',
        },
        {
          type: 'bullets',
          items: [
            'Reversible until February 2027, when the first lease notice is served',
            'Funded from the approved 2026 capital budget',
            'Net cash positive by the end of 2027',
          ],
        },
      ],
    },
  },
}

export const titleBand = defineLayout({
  name: 'title-band',
  meta,
  legacyContent: { toSlots: allInto('body') },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    // Full-width colored title bar at the top, body below as one column. The
    // title-band is styled differently from a normal title (filled background,
    // larger type) so it reads as a section/topic heading on a content slide.
    const titleStrip = html`
      <div class="verso-title-band">
        ${headerBlock(slide)}
        ${slide.title ? html`<h1 class="verso-title-band-title">${inline(slide.title)}</h1>` : ''}
      </div>
    `
    const body = html`<div class="verso-content">${renderAll(slot(ctx, 'body'), ctx)}</div>`
    if (z.perZone) {
      return html`
        <div class="layout-title-band has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          <div class="verso-title-zone" data-h-title="${z.title.horizontal}" data-v-title="${z.title.vertical}">
            ${titleStrip}
          </div>
          ${contentZone(body, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-title-band" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${titleStrip}
        ${body}
      </div>
    `
  },
})
