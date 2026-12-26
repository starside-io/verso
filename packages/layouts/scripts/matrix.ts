import type { Align, ContentBlock, Manifest, Slide } from '@starside-io/verso-schema'

// Synthetic legacy (`content`) slides covering every built-in layout. The
// example decks only exercise the happy path, so this crosses each layout with
// block counts, block mixes, alignments and path-gated blocks. Used by
// render-snapshot.ts and by the migration tests.

const heading = (text: string): ContentBlock => ({ type: 'heading', level: 3, text })
const text = (value: string): ContentBlock => ({ type: 'text', text: value })
const card = (header: string): ContentBlock => ({
  type: 'card',
  header,
  icon: 'target',
  content: [heading(`${header} heading`), text(`${header} body`)],
})
const image = (name: string): ContentBlock => ({ type: 'image', src: `${name}.png`, alt: name })

export const MATRIX_CONTENT: Record<string, ContentBlock[]> = {
  empty: [],
  'text-1': [text('one')],
  'text-2': [text('one'), text('two')],
  'text-3': [text('one'), text('two'), text('three')],
  'text-7': ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(text),
  'cards-4': ['a', 'b', 'c', 'd'].map(card),
  'cards-then-body': [card('a'), card('b'), heading('Why'), text('because'), card('late')],
  'heading-groups': [heading('H1'), text('a'), text('b'), heading('H2'), text('c'), heading('H3')],
  'leading-text': [text('intro'), heading('H1'), text('a'), heading('H2'), text('b')],
  'image-first': [image('x'), heading('H1'), text('a')],
  'image-late': [text('a'), image('x'), image('y'), text('b')],
  'quote-late': [text('a'), { type: 'quote', text: 'Q', attribution: 'Someone' }, text('b')],
  bullets: [heading('Skip'), { type: 'bullets', items: ['x', { text: 'y', icon: 'star' }] }],
  nested: [{ type: 'panel', content: [card('inner'), text('t')] }, text('after')],
}

// Appended to MATRIX_CONTENT for the full snapshot: blocks gated by audience.
export const MATRIX_PATH_GATED: Record<string, ContentBlock[]> = {
  'path-gated': [
    { ...text('only a'), path_include: ['a'] },
    text('shared 1'),
    { ...card('not a'), path_exclude: ['a'] },
    text('shared 2'),
    { ...image('z'), path_include: ['b'] },
  ],
}

export const MATRIX_ALIGN: Record<string, Align | undefined> = {
  default: undefined,
  flat: { horizontal: 'right', vertical: 'bottom' },
  zones: { title: { vertical: 'top' }, content: { horizontal: 'center', vertical: 'middle' } },
}

export const buildMatrixDeck = (
  layoutNames: readonly string[],
  contents: Record<string, ContentBlock[]>,
): { manifest: Manifest; slides: Map<string, Slide> } => {
  const slides = new Map<string, Slide>()
  for (const layout of layoutNames) {
    for (const [contentName, content] of Object.entries(contents)) {
      for (const [alignName, align] of Object.entries(MATRIX_ALIGN)) {
        const id = `${layout}--${contentName}--${alignName}`
        slides.set(id, { id, header: 'Kicker', title: 'Title & "quotes"', layout, content, align })
      }
      const bare = `${layout}--${contentName}--untitled`
      slides.set(bare, { id: bare, layout, content })
    }
  }
  return {
    manifest: {
      title: 'Matrix',
      theme: {
        name: 'matrix',
        colors: { primary: '#1a3c6e', secondary: '#4a90d9', classic: '#f4f4f4' },
      },
      paths: { a: { label: 'A' }, b: { label: 'B' } },
      // A section marker plus a short outline keeps the auto agenda deterministic.
      slide_order: [{ type: 'section', id: 's', title: 'Section' }, ...slides.keys()],
    },
    slides,
  }
}
