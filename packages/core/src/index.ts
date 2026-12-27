export { resolvePath, listPaths, type ResolvePathOptions } from './resolvePath.js'
export {
  resolveDeckColors,
  resolveSlideColors,
  resolveBlockColors,
  themeToColors,
  colorsToCssVars,
  resolveInks,
  type ResolvedColors,
} from './resolveColors.js'
export { flattenContent, flattenSlots, type IndexedSlotBlock } from './flattenContent.js'
export { type BlockPath, formatBlockPath, parseBlockPath, splitBlockPath } from './blockPath.js'
export { resolveThemeRef } from './resolveTheme.js'
export {
  type Rgb,
  contrast,
  inkOn,
  inkOnFill,
  legible,
  luminance,
  mixRgb,
  parseColor,
} from './color.js'
export { safeCssColor } from './cssColor.js'
export { fontFaceCss, themeToCssVars } from './themeTokens.js'
