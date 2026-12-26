export { defineConfig, defineLayout, defineTheme, defineComponent } from './define.js'
export { buildRegistry, type BuildRegistryInput } from './registry.js'
export {
  mount,
  renderDeck,
  type MountResult,
  type RenderDeckOptions,
  type RenderedDeck,
} from './render.js'
export {
  validateDeck,
  validateSlide,
  isBlockingIssue,
  formatIssues,
  closest as closestNames,
  type DeckIssue,
  type ValidateDeckInput,
} from './validate.js'
export { mapContentToSlots } from './slots.js'
export {
  type BlockPath,
  formatBlockPath,
  parseBlockPath,
  splitBlockPath,
} from '@starside-io/verso-core'
export { html, raw, escapeHtml, isRaw, renderToString, type RawHtml } from './html.js'
export { inline, inlineToPlainText } from './inline.js'
export { sanitizeHtml, sanitizeSvg, scopeCss } from './sanitize.js'
export {
  setIconResolver,
  setIconLoader,
  resolveIcon,
  requestIconLoad,
  getCachedIcon,
  getIconCacheSnapshot,
  primeIconCache,
  applyIconAttrs,
  type IconWeightName,
} from './icons.js'
export {
  blockCatalog,
  commonBlockFields,
  type BlockCatalogEntry,
  type BlockCategory,
  type BlockField,
} from './components/catalog.js'
export { scaffoldSlide } from './scaffold.js'
export type {
  ComponentDef,
  LayoutDef,
  LayoutMeta,
  LayoutSlotDef,
  LegacyContentDef,
  SlotBlock,
  LayoutContext,
  DeckOutlineEntry,
  RenderContext,
  RenderResult,
  ThemeDef,
  VersoConfig,
  ResolvedRegistry,
  MountOptions,
} from './types.js'
