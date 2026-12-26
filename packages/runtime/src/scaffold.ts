import type { LayoutDef } from './types.js'

const titleFromId = (id: string): string =>
  id.replace(/[-_.]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())

/**
 * A new slide that is valid for its layout. Layouts with metadata start from
 * their catalog example, so every required slot is filled with sample content;
 * others (custom layouts, unknown names) get a single text block.
 */
export const scaffoldSlide = (
  id: string,
  layoutName: string,
  layout?: LayoutDef,
): Record<string, unknown> => {
  const base = { id, title: titleFromId(id), layout: layoutName }
  const example = layout?.meta?.example
  if (typeof example === 'object' && example !== null) {
    return { ...structuredClone(example), ...base }
  }
  return { ...base, content: [{ type: 'text', text: 'Edit this slide.' }] }
}
