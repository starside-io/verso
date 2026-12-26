import { type LayoutMeta, defineLayout, html, inline, isFigure } from '@starside-io/verso-runtime'
import type { ContentBlock, HeadingBlock } from '@starside-io/verso-schema'
import { flow, frame, headingGroupEach, slot } from '../../shared.js'

const meta: LayoutMeta = {
  label: 'Compare',
  category: 'Structured',
  description:
    'Two equal panels side by side, each with a header strip naming the option; the left strip is neutral, the right one carries the brand color.',
  whenToUse:
    'Judging two alternatives on the same points: before and after, option A and B, us and them.',
  avoidWhen: 'The two sides are not alternatives. Use two-col.',
  usesTitle: true,
  usesHeader: true,
  slots: [
    {
      name: 'left',
      description:
        'First option, usually the baseline. Start with a heading (it becomes the header strip), then the points. A level 1 heading holding a number ("11 days") is set as a poster-size figure.',
      min: 1,
    },
    {
      name: 'right',
      description:
        'Second option, usually the recommended one. Same structure and same order of points, and a figure when the other side has one.',
      min: 1,
    },
  ],
  example: {
    id: 'compare',
    header: 'Options',
    title: 'Consolidating costs less than half as much and saves three times more',
    layout: 'compare',
    slots: {
      left: [
        { type: 'heading', level: 2, text: 'Upgrade all seven hubs' },
        {
          type: 'table',
          columns: ['Measure', 'Result'],
          rows: [
            ['One-off investment', '$44M'],
            ['Saving a year from 2028', '$9M'],
            ['Utilisation in 2028', '62%'],
            ['Roles affected', 'None'],
          ],
        },
        { type: 'text', text: 'Adds capacity where demand has already left.' },
      ],
      right: [
        { type: 'heading', level: 2, text: 'Consolidate to three' },
        {
          type: 'table',
          columns: ['Measure', 'Result'],
          rows: [
            ['One-off investment', '$19M'],
            ['Saving a year from 2028', '$31M'],
            ['Utilisation in 2028', '85%'],
            ['Roles affected', '410'],
          ],
        },
        { type: 'text', text: 'Puts capacity where customers are.' },
      ],
    },
    source: 'Meridian Parcel cost model, base case (illustrative)',
  },
}

export const compare = defineLayout({
  name: 'compare',
  meta,
  legacyContent: { toSlots: headingGroupEach('left', 'right'), minBlocks: 2, minHeadings: 2 },
  render: (slide, ctx) => {
    const side = (name: string) => {
      // A leading heading becomes the side's header strip.
      const entries = slot(ctx, name)
      const first = entries[0]?.block
      // A level 1 heading holding a number is the side's figure, whether it
      // follows the header strip or stands alone.
      const isPoster = (b: ContentBlock | undefined): b is HeadingBlock =>
        b?.type === 'heading' &&
        (b as HeadingBlock).level === 1 &&
        isFigure((b as HeadingBlock).text)
      const heading =
        first?.type === 'heading' && !isPoster(first) ? (first as HeadingBlock) : undefined
      return html`
        <div class="verso-compare-side verso-compare-${name}">
          ${heading ? html`<h2 class="verso-compare-header">${inline(heading.text)}</h2>` : ''}
          ${flow(heading ? entries.slice(1) : entries, ctx, 'verso-fill')}
        </div>
      `
    }
    return frame(
      'compare',
      slide,
      html`<div class="verso-cols">${side('left')}${side('right')}</div>`,
    )
  },
})
