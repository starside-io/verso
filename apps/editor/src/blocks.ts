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
