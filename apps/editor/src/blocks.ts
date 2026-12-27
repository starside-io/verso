import type { ContentBlock } from '@starside-io/verso-schema'

export interface BlockMenuEntry {
  type: string
  label: string
  category: 'Text' | 'Media' | 'Containers' | 'Decoration'
  stub: () => ContentBlock
}

export const BLOCK_MENU: BlockMenuEntry[] = [
  // Text
  {
    type: 'heading',
    label: 'Heading',
    category: 'Text',
    stub: () => ({ type: 'heading', level: 2, text: 'Heading' }),
  },
  { type: 'text', label: 'Text', category: 'Text', stub: () => ({ type: 'text', text: 'Text' }) },
  {
    type: 'bullets',
    label: 'Bullets',
    category: 'Text',
    stub: () => ({ type: 'bullets', items: ['Bullet a', 'Bullet b'] }),
  },
  {
    type: 'quote',
    label: 'Quote',
    category: 'Text',
    stub: () => ({ type: 'quote', text: 'A short, punchy quote.', attribution: 'Attribution' }),
  },

  // Media
  {
    type: 'image',
    label: 'Image',
    category: 'Media',
    stub: () => ({ type: 'image', src: 'https://placehold.co/1200x800', alt: 'Image' }),
  },
  {
    type: 'code',
    label: 'Code',
    category: 'Media',
    stub: () => ({ type: 'code', language: 'ts', source: 'const verso = "hello"' }),
  },
  {
    type: 'embed',
    label: 'Embed',
    category: 'Media',
    stub: () => ({
      type: 'embed',
      src: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      title: 'Embedded video',
      aspect: '16:9',
      fallback_text: 'Open the deck online to play this video.',
    }),
  },

  {
    type: 'chart',
    label: 'Chart',
    category: 'Media',
    stub: () => ({
      type: 'chart',
      kind: 'column',
      categories: ['2023', '2024', '2025'],
      series: [{ name: 'Revenue', values: [12, 18, 31] }],
      unit: '$M',
      highlight: { category: '2025' },
    }),
  },

  // Containers
  {
    type: 'card',
    label: 'Card',
    category: 'Containers',
    stub: () => ({
      type: 'card',
      tone: 'surface',
      variant: 'soft',
      content: [
        { type: 'heading', level: 3, text: 'Card title' },
        { type: 'text', text: 'Card body.' },
      ],
    }),
  },
  {
    type: 'panel',
    label: 'Panel',
    category: 'Containers',
    stub: () => ({
      type: 'panel',
      tone: 'primary',
      variant: 'soft',
      content: [{ type: 'text', text: 'Panel content.' }],
    }),
  },

  // Decoration
  {
    type: 'icon',
    label: 'Icon',
    category: 'Decoration',
    stub: () => ({ type: 'icon', name: 'lightning', weight: 'regular', size: 48, tone: 'primary' }),
  },
  {
    type: 'callout',
    label: 'Callout',
    category: 'Decoration',
    stub: () => ({ type: 'callout', tone: 'info', text: 'Heads up.' }),
  },
  {
    type: 'badge',
    label: 'Badge',
    category: 'Decoration',
    stub: () => ({ type: 'badge', tone: 'accent', variant: 'soft', text: 'New' }),
  },
  {
    type: 'accent-bar',
    label: 'Accent bar',
    category: 'Decoration',
    stub: () => ({ type: 'accent-bar', tone: 'accent', size: 'thick' }),
  },
  {
    type: 'divider',
    label: 'Divider',
    category: 'Decoration',
    stub: () => ({ type: 'divider', tone: 'muted' }),
  },

  // Rich content
  {
    type: 'table',
    label: 'Table',
    category: 'Media',
    stub: () => ({
      type: 'table',
      columns: ['Region', 'FY24', 'FY25'],
      rows: [
        ['EMEA', '120', '148'],
        ['APAC', '86', '117'],
        ['Total', '206', '265'],
      ],
      total_row: true,
    }),
  },
  {
    type: 'matrix',
    label: '2x2 matrix',
    category: 'Media',
    stub: () => ({
      type: 'matrix',
      x_axis: { label: 'Ease of delivery' },
      y_axis: { label: 'Value' },
      quadrants: {
        top_left: 'Big bets',
        top_right: 'Do first',
        bottom_left: 'Drop',
        bottom_right: 'Quick wins',
      },
      items: [
        { label: 'Option A', x: 0.75, y: 0.8, highlight: true },
        { label: 'Option B', x: 0.3, y: 0.65 },
        { label: 'Option C', x: 0.6, y: 0.25 },
      ],
    }),
  },
  {
    type: 'gantt',
    label: 'Gantt',
    category: 'Media',
    stub: () => ({
      type: 'gantt',
      columns: ['Q1', 'Q2', 'Q3', 'Q4'],
      workstreams: [
        {
          label: 'Workstream',
          rows: [
            { label: 'Prepare', start: 'Q1', end: 'Q2' },
            {
              label: 'Roll out',
              start: 'Q3',
              end: 'Q3',
              tone: 'primary',
              milestones: [{ at: 3, label: 'Go-live' }],
            },
          ],
        },
      ],
    }),
  },
  {
    type: 'driver-tree',
    label: 'Driver tree',
    category: 'Media',
    stub: () => ({
      type: 'driver-tree',
      root: {
        label: 'Revenue',
        value: '$100M',
        operator: '*',
        children: [
          { label: 'Customers', value: '50K' },
          { label: 'Revenue per customer', value: '$2,000', tone: 'primary' },
        ],
      },
    }),
  },
  {
    type: 'svg',
    label: 'SVG',
    category: 'Media',
    stub: () => ({
      type: 'svg',
      alt: 'Two connected boxes',
      source:
        '<svg viewBox="0 0 320 100"><g fill="none" stroke="var(--color-primary)" stroke-width="3"><rect x="10" y="20" width="110" height="60"/><rect x="200" y="20" width="110" height="60"/><path d="M120 50H200"/></g></svg>',
    }),
  },
  {
    type: 'html',
    label: 'HTML',
    category: 'Media',
    stub: () => ({
      type: 'html',
      source: '<p class="lead">Custom HTML</p>',
      css: '.lead { color: var(--color-primary); font-size: 2rem; }',
    }),
  },
]

export const BLOCK_CATEGORIES: BlockMenuEntry['category'][] = [
  'Text',
  'Media',
  'Containers',
  'Decoration',
]

export const blockStub = (type: string): ContentBlock | undefined =>
  BLOCK_MENU.find((entry) => entry.type === type)?.stub()
