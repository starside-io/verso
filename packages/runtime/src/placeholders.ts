import type { BulletItem, ContentBlock } from '@starside-io/verso-schema'

// Neutral stand-ins for the sample content of a layout: the same kinds of
// blocks in the same slots, with nothing in them that could be mistaken for a
// fact and end up in a real deck.

export const PLACEHOLDER_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><path fill="#8b8f9c" fill-opacity=".28" d="M0 0h1200v800H0z"/><path fill="#8b8f9c" fill-opacity=".45" d="m240 600 240-270 150 160 110-110 220 220z"/><circle cx="800" cy="250" r="55" fill="#8b8f9c" fill-opacity=".45"/></svg>',
)}`

const POINTS = ['First point', 'Second point', 'Third point']
const NAMES = ['Item A', 'Item B', 'Item C']
const VALUES = [10, 20, 30]

/** The same kind of block with placeholder content. */
export const placeholderFor = (block: ContentBlock): ContentBlock => {
  // The custom-block fallback types every field as unknown.
  const b = block as Record<string, any> & { type: string }
  const out = (() => {
    switch (b.type) {
      case 'heading':
        return { ...b, text: /\d/.test(b.text ?? '') ? '00%' : 'Heading' }
      case 'bullets': {
        const items = (b.items as BulletItem[] | undefined) ?? POINTS
        return { ...b, items: items.slice(0, 3).map((_, i) => POINTS[i]) }
      }
      case 'quote':
        return { ...b, text: 'Add the quote here.', attribution: 'Name, role' }
      case 'callout':
        return { ...b, text: 'Add the key message here.' }
      case 'badge':
        return { ...b, text: 'Label' }
      case 'icon':
        return { ...b, name: 'placeholder', label: undefined }
      case 'image':
        return { type: 'image', src: PLACEHOLDER_IMAGE, alt: 'Placeholder image' }
      case 'table':
        return { type: 'table', columns: ['Column', 'Column'], rows: NAMES.map((n) => [n, '0']) }
      case 'chart':
        return {
          type: 'chart',
          kind: ['scatter', 'waterfall'].includes(b.kind) ? 'column' : (b.kind ?? 'column'),
          categories: NAMES,
          series: [{ name: 'Series', values: VALUES }],
        }
      case 'card':
      case 'panel':
        return {
          ...b,
          ...(b.header ? { header: 'Heading' } : {}),
          ...(b.icon ? { icon: 'placeholder' } : {}),
          content: ((b.content as ContentBlock[] | undefined) ?? []).map(placeholderFor),
        }
      case 'accent-bar':
      case 'divider':
        return b
      case 'text':
        return { ...b, text: 'Add text here.' }
      default:
        return { type: 'text', text: 'Add text here.' }
    }
  })()
  // Drops undefined keys, so equality with a saved block works.
  return JSON.parse(JSON.stringify(out)) as ContentBlock
}
