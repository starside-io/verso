import { type LayoutMeta, defineLayout, html, inline } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import { firstOfType, renderAll, slot, slotImage } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Author / contact',
  category: 'Openers / closers',
  description: 'Portrait on the left; role, name and a short biography on the right.',
  whenToUse: 'Introducing one speaker, expert or point of contact.',
  avoidWhen: 'You are introducing a team. Use icon-grid or three-col with one card per person.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'portrait',
      description: 'Portrait photo. A neutral placeholder is drawn when left out.',
      accepts: ['image'],
      max: 1,
    },
    {
      name: 'body',
      description:
        'Biography and contact lines under the name. The slide title is the name, the header the role.',
    },
  ],
  example: {
    id: 'author',
    header: 'Programme lead',
    title: 'Elena Marchetti',
    layout: 'author',
    omit_from_agenda: true,
    slots: {
      portrait: [
        {
          type: 'image',
          src: 'https://placehold.co/800x800/1f3a5f/f4f6f8?text=EM',
          alt: 'Portrait of Elena Marchetti',
        },
      ],
      body: [
        {
          type: 'text',
          text: 'Has led three network consolidations in European parcel delivery, the last one finishing four months early.',
        },
        {
          type: 'bullets',
          items: ['elena.marchetti@example.com', 'Milan, available Tuesday to Thursday'],
        },
      ],
    },
  },
}

export const author = defineLayout({
  name: 'author',
  meta,
  legacyContent: { toSlots: firstOfType('image', 'portrait', 'body') },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'middle' })
    const image = slotImage(ctx, 'portrait')
    // Author is the one layout where title and content live in the same right
    // column inside a 2-col grid. Per-zone wrappers apply inside that column
    // when opted in; otherwise we keep the historical sibling order so the
    // existing CSS rules around `.verso-author-info` keep working.
    const portrait = html`
      <div class="verso-author-portrait">
        ${
          image
            ? html`<img class="verso-author-img" src="${image.src}" alt="${image.alt ?? ''}" />`
            : html`<div class="verso-author-placeholder"></div>`
        }
      </div>
    `
    const role = slide.header
      ? html`<div class="verso-author-role">${inline(slide.header)}</div>`
      : ''
    const name = slide.title ? html`<h1 class="verso-author-name">${inline(slide.title)}</h1>` : ''
    const body = html`<div class="verso-side-content">${renderAll(slot(ctx, 'body'), ctx)}</div>`
    if (z.perZone) {
      return html`
        <div class="layout-author has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          <div class="verso-cols verso-author-cols">
            ${portrait}
            <div class="verso-author-info">
              <div class="verso-title-zone" data-h-title="${z.title.horizontal}" data-v-title="${z.title.vertical}">
                ${role}
                ${name}
              </div>
              <div class="verso-content-zone" data-h-content="${z.content.horizontal}" data-v-content="${z.content.vertical}">
                ${body}
              </div>
            </div>
          </div>
        </div>
      `
    }
    return html`
      <div class="layout-author" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        <div class="verso-cols verso-author-cols">
          ${portrait}
          <div class="verso-author-info">
            ${role}
            ${name}
            ${body}
          </div>
        </div>
      </div>
    `
  },
})
