import { type LayoutMeta, defineLayout } from '@starside-io/verso-runtime'
import { columns, frame, splitEvenly } from '../../shared.js'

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
        {
          type: 'text',
          text: 'Exit four leases and fill the hubs that stay open. Worth **$22M a year**.',
        },
        {
          type: 'bullets',
          items: [
            'Owned by the VP Operations, who signs every closure',
            'Starts with Dijon, where the lease ends first',
            'Depends on the works council agreement',
          ],
        },
      ],
      center: [
        { type: 'heading', level: 3, text: 'Automation' },
        {
          type: 'text',
          text: 'Install sorting lines in the three hubs that stay open. Worth **$6M a year**.',
        },
        {
          type: 'bullets',
          items: [
            'Owned by the CTO, with one site lead for each line',
            'Starts in Lyon, already proven in the pilot',
            'Depends on power upgrades in Turin and Mainz',
          ],
        },
      ],
      right: [
        { type: 'heading', level: 3, text: 'Carriers' },
        {
          type: 'text',
          text: 'Tender line-haul again on fewer and fuller lanes. Worth **$3M a year**.',
        },
        {
          type: 'bullets',
          items: [
            'Owned by the CPO, together with regional planning',
            'Starts once the final list of lanes is frozen',
            'Depends on dates the other two streams confirm',
          ],
        },
      ],
    },
    source: 'Meridian Parcel programme charter; savings from 2028 (illustrative)',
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
  render: (slide, ctx) => frame('three-col', slide, columns(['left', 'center', 'right'], ctx)),
})
