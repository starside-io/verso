import { type LayoutCatalogEntry, layoutCatalog } from '@starside-io/verso-layouts'

// Built-in layouts for the Layout dropdown, straight from the layout catalog.
// Custom layouts (defined in verso.config.ts) do not appear here. Users can
// still set them by editing JSON directly.
export type LayoutEntry = Pick<LayoutCatalogEntry, 'name' | 'label' | 'category'>

export const BUILT_IN_LAYOUTS: LayoutEntry[] = layoutCatalog
