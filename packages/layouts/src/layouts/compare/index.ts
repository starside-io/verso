import { type LayoutMeta, defineLayout, html } from '@starside-io/verso-runtime'
import { type HeadingBlock, resolveZoneAlign } from '@starside-io/verso-schema'
import {
  contentZone,
  headerBlock,
  headingGroupEach,
  renderAll,
  slot,
  titleBlock,
  titleZone,
} from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Compare',
  category: 'Structured',
  description: 'Two framed panels side by side, each with a header strip naming the option.',
  whenToUse:
    'Judging two alternatives on the same points: before and after, option A and B, us and them.',
  avoidWhen: 'The two sides are not alternatives. Use two-col.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description:
        'First option, usually the baseline. Start with a heading (it becomes the header strip), then the points.',
      min: 1,
    },
    {
      name: 'right',
      description:
        'Second option, usually the recommended one. Same structure and same order of points.',
      min: 1,
    },
  ],
  example: {
    id: 'compare',
    header: 'Options',
    title: 'Three automated hubs beat seven upgraded ones on cost and speed',
    layout: 'compare',
    slots: {
      left: [
        { type: 'heading', level: 2, text: 'Upgrade all seven hubs' },
        {
          type: 'bullets',
          items: [
            '$44M capital spend',
            '4% lower unit cost by 2028',
            'No site closures, no redundancy cost',
            'Utilisation stays below 65%',
          ],
        },
      ],
      right: [
        { type: 'heading', level: 2, text: 'Consolidate to three' },
        {
          type: 'bullets',
          items: [
            '$19M capital spend',
            '14% lower unit cost by 2028',
            '410 roles affected, 260 redeployed',
            'Utilisation rises to 86%',
          ],
        },
      ],
    },
  },
}

export const compare = defineLayout({
  name: 'compare',
  meta,
  legacyContent: { toSlots: headingGroupEach('left', 'right'), minBlocks: 2, minHeadings: 2 },
  render: (slide, ctx) => {
    const z = resolveZoneAlign(slide.align, { horizontal: 'left', vertical: 'top' })
    const renderSide = (name: string, sideClass: string) => {
      // A leading heading becomes the side's header strip.
      const entries = slot(ctx, name)
      const first = entries[0]?.block
      const heading = first?.type === 'heading' ? (first as HeadingBlock) : undefined
      return html`
      <div class="verso-compare-side ${sideClass}">
        ${heading ? html`<div class="verso-compare-header">${heading.text}</div>` : ''}
        <div class="verso-side-content">${renderAll(heading ? entries.slice(1) : entries, ctx)}</div>
      </div>
    `
    }
    const grid = html`
      <div class="verso-cols verso-compare-cols">
        ${renderSide('left', 'verso-compare-left')}
        ${renderSide('right', 'verso-compare-right')}
      </div>
    `
    if (z.perZone) {
      return html`
        <div class="layout-compare has-zones" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
          ${titleZone(slide, z.title.horizontal, z.title.vertical)}
          ${contentZone(grid, z.content.horizontal, z.content.vertical)}
        </div>
      `
    }
    return html`
      <div class="layout-compare" data-h="${z.content.horizontal}" data-v="${z.content.vertical}">
        ${headerBlock(slide)}
        ${titleBlock(slide)}
        ${grid}
      </div>
    `
  },
})
