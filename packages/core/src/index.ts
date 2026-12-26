export { resolvePath, listPaths, type ResolvePathOptions } from './resolvePath.js'
export {
  resolveDeckColors,
  resolveSlideColors,
  resolveBlockColors,
  themeToColors,
  colorsToCssVars,
  type ResolvedColors,
} from './resolveColors.js'
export { flattenContent, flattenSlots, type IndexedSlotBlock } from './flattenContent.js'
export { type BlockPath, formatBlockPath, parseBlockPath, splitBlockPath } from './blockPath.js'
export { resolveThemeRef } from './resolveTheme.js'
