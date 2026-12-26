export { defineConfig, defineLayout, defineTheme, defineComponent } from './define.js'
export { buildRegistry, type BuildRegistryInput } from './registry.js'
export { renderDeck, type RenderDeckOptions, type RenderedDeck } from './render.js'
export { mount, progressHtml, type MountResult } from './mount.js'
export { type CanvasSize, DEFAULT_CANVAS, canvasVars, stageHtml } from './stage.js'
export { FIT_STEPS, type FitResult } from './fit.js'
export { slideDensity, type Density } from './density.js'
export {
  validateDeck,
  validateSlide,
  isBlockingIssue,
  formatIssues,
  closest as closestNames,
  type DeckIssue,
  type ValidateDeckInput,
} from './validate.js'
export {
  describeZodError,
  parseSlideFiles,
  unreadableFile,
  type SlideFiles,
} from './slide-files.js'
export { mapContentToSlots } from './slots.js'
export {
  type BlockPath,
  formatBlockPath,
  parseBlockPath,
  splitBlockPath,
} from '@starside-io/verso-core'
export { html, raw, escapeHtml, isRaw, renderToString, type RawHtml } from './html.js'
export { inline, inlineToPlainText } from './inline.js'
export { figure, figureChars, isFigure } from './figure.js'
export { typographic } from './typography.js'
export { sanitizeHtml, sanitizeSvg, scopeCss } from './sanitize.js'
export {
  hydrateIcons,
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
export { scaffoldSlide, type ScaffoldOptions } from './scaffold.js'
export { placeholderFor } from './placeholders.js'
export type {
  ComponentDef,
  LayoutDef,
  LayoutFrame,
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
