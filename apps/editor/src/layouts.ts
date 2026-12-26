import { type LayoutCatalogEntry, layoutCatalog } from '@starside-io/verso-layouts'

// Built-in layouts for the picker, straight from the catalog. Aliases exist only
// for older decks and are not offered. Layouts from verso.config.ts are not
// known here; they can be set in the JSON panel.
const PICKABLE = layoutCatalog.filter((l) => !l.aliasOf)

export interface LayoutGroup {
  category: string
  layouts: LayoutCatalogEntry[]
}

/** Layouts by category. Every word of the query must match, name matches first. */
export const searchLayouts = (query = ''): LayoutGroup[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const nameOf = (l: LayoutCatalogEntry) => `${l.name} ${l.label}`.toLowerCase()
  const inName = PICKABLE.filter((l) => words.every((w) => nameOf(l).includes(w)))
  const found =
    inName.length > 0
      ? inName
      : PICKABLE.filter((l) => {
          const text = `${nameOf(l)} ${l.category} ${l.description} ${l.whenToUse}`.toLowerCase()
          return words.every((w) => text.includes(w))
        })
  const groups = new Map<string, LayoutCatalogEntry[]>()
  for (const l of found) groups.set(l.category, [...(groups.get(l.category) ?? []), l])
  return [...groups].map(([category, layouts]) => ({ category, layouts }))
}
