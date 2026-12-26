import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { resolveZoneAlign } from '@starside-io/verso-schema'
import {
  contentZone,
  headerBlock,
  renderAll,
  slot,
  splitEvenly,
  titleBlock,
  titleZone,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Three columns',
  category: 'Core',
  description: 'Title above three equal columns of free-form blocks, side by side.',
  whenToUse:
    'Exactly three parallel items that each need more than a line, such as workstreams, options or customer segments.',
  avoidWhen: 'The items are sequential. Use process or timeline to show the order.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description: 'First column: a short heading, then its text or bullets.',
      min: 1,
    },
    { name: 'center', description: 'Second column, same block pattern as the first.', min: 1 },
    { name: 'right', description: 'Third column, same block pattern as the first.', min: 1 },
  ],
  example: {
    id: 'three-col',
    header: 'Programme structure',
    title: 'Three workstreams run in parallel, each with one accountable owner',
    layout: 'three-col',
    slots: {
      left: [
        { type: 'heading', level: 3, text: 'Footprint' },
        { type: 'text', text: 'Exit four leases and move their volume to the retained hubs.' },
        { type: 'bullets', items: ['Owner: VP Operations', 'Saving: $22M a year'] },
      ],
      center: [
        { type: 'heading', level: 3, text: 'Automation' },
        { type: 'text', text: 'Install sortation lines in the three hubs that stay open.' },
        { type: 'bullets', items: ['Owner: CTO', 'Saving: $6M a year'] },
      ],
      right: [
        { type: 'heading', level: 3, text: 'Carrier contracts' },
        { type: 'text', text: 'Re-tender line-haul on the new, shorter set of lanes.' },
        { type: 'bullets', items: ['Owner: CPO', 'Saving: $3M a year'] },
      ],
    },
  },
}

export const threeCol = defineLayout({
  name: 'three-col',
  meta,
  legacyContent: {
    toSlots: splitEvenly('left', 'center', 'right'),
    minBlocks: 3,
    minBlocksHint: 'one per column',
    multipleOf: 3,
  },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const cols = ['left', 'center', 'right'].map((name) => slot(ctx, name))
    const grid = html`
      <div class="verso-cols verso-cols-3">
        ${cols.map(
          (col) => html`
            <div class="verso-col">
              <div class="verso-side-content">${renderAll(col, ctx)}</div>
            </div>
          `,
        )}
      </div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-three-col has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(grid, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-three-col" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${grid}
      </div>
    `
  },
})
