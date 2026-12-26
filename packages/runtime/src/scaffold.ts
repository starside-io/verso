import type { ContentBlock } from '@starside-io/verso-schema'
import { PLACEHOLDER_IMAGE, placeholderFor } from './placeholders.js'
import type { LayoutDef } from './types.js'

const titleFromId = (id: string): string =>
  id.replace(/[-_.]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())

export interface ScaffoldOptions {
  /** Default: derived from the id. */
  title?: string
  /**
   * Replace the example's words, numbers and pictures with neutral
   * placeholders. Off by default: the CLI keeps the example, because an AI
   * agent learns the shape of a slot from real content and `verso validate`
   * flags what it forgets to replace. The editor and the dev server turn it on.
   */
  placeholders?: boolean
}

/** Sample pictures live in the gallery deck, so a new project gets a neutral one. */
const withoutSampleAssets = <T>(value: T): T =>
  JSON.parse(
    JSON.stringify(value, (_key, v) =>
      v?.type === 'image' && String(v.src).startsWith('assets/')
        ? { ...v, src: PLACEHOLDER_IMAGE }
        : v,
    ),
  )

/**
 * A new slide that is valid for its layout. Layouts with metadata start from
 * their catalog example, so every required slot is filled; others (custom
 * layouts, unknown names) get a single text block.
 */
export const scaffoldSlide = (
  id: string,
  layoutName: string,
  layout?: LayoutDef,
  { title = titleFromId(id), placeholders = false }: ScaffoldOptions = {},
): Record<string, unknown> => {
  const base = { id, title, layout: layoutName }
  const example = layout?.meta?.example
  if (typeof example !== 'object' || example === null) {
    const text = placeholders ? 'Add text here.' : 'Edit this slide.'
    return { ...base, content: [{ type: 'text', text }] }
  }
  if (!placeholders) return { ...withoutSampleAssets(example), ...base }

  // Only the structure is kept. Header, notes and source are example text.
  const { slots, align } = example as { slots?: Record<string, ContentBlock[]>; align?: unknown }
  return {
    ...base,
    ...(slots && Object.keys(slots).length > 0
      ? {
          slots: Object.fromEntries(
            Object.entries(slots).map(([name, blocks]) => [name, blocks.map(placeholderFor)]),
          ),
        }
      : {}),
    ...(align ? { align: structuredClone(align) } : {}),
  }
}
