import type { LayoutMeta } from '@starside-io/verso-runtime'
import { agenda } from './layouts/agenda/index.js'
import { author } from './layouts/author/index.js'
import { bento } from './layouts/bento/index.js'
import { bigNumber } from './layouts/big-number/index.js'
import { calloutBanner } from './layouts/callout-banner/index.js'
import { chapter } from './layouts/chapter/index.js'
import { closing } from './layouts/closing/index.js'
import { compare } from './layouts/compare/index.js'
import { content } from './layouts/content/index.js'
import { cover } from './layouts/cover/index.js'
import { executiveSummary } from './layouts/executive-summary/index.js'
import { fullImage } from './layouts/full-image/index.js'
import { hero } from './layouts/hero/index.js'
import { iconGrid } from './layouts/icon-grid/index.js'
import { imageLeft } from './layouts/image-left/index.js'
import { imageRight } from './layouts/image-right/index.js'
import { kpiBand } from './layouts/kpi-band/index.js'
import { oneThirdLeft } from './layouts/one-third-left/index.js'
import { oneThirdRight } from './layouts/one-third-right/index.js'
import { pictureFill } from './layouts/picture-fill/index.js'
import { pictureWithCaption } from './layouts/picture-with-caption/index.js'
import { processFlow } from './layouts/process/index.js'
import { qAndA } from './layouts/q-and-a/index.js'
import { quad } from './layouts/quad/index.js'
import { quote } from './layouts/quote/index.js'
import { roadmap } from './layouts/roadmap/index.js'
import { section } from './layouts/section/index.js'
import { splitVertical } from './layouts/split-vertical/index.js'
import { stats } from './layouts/stats/index.js'
import { swot } from './layouts/swot/index.js'
import { threeCol } from './layouts/three-col/index.js'
import { timeline } from './layouts/timeline/index.js'
import { titleBand } from './layouts/title-band/index.js'
import { titleOnly } from './layouts/title-only/index.js'
import { twoCol } from './layouts/two-col/index.js'
import { twoThirdsLeft } from './layouts/two-thirds-left/index.js'
import { twoThirdsRight } from './layouts/two-thirds-right/index.js'

export {
  content,
  twoCol,
  threeCol,
  imageLeft,
  imageRight,
  hero,
  fullImage,
  cover,
  section,
  chapter,
  closing,
  author,
  titleOnly,
  agenda,
  executiveSummary,
  compare,
  stats,
  bigNumber,
  quote,
  timeline,
  roadmap,
  qAndA,
  oneThirdLeft,
  oneThirdRight,
  twoThirdsLeft,
  twoThirdsRight,
  splitVertical,
  quad,
  swot,
  iconGrid,
  kpiBand,
  bento,
  pictureFill,
  pictureWithCaption,
  processFlow,
  titleBand,
  calloutBanner,
}
export { migrateSlideToSlots } from './migrate.js'

// Grouped by category. The editor menu, the docs tables and the gallery follow
// this order.
export const builtInLayouts = [
  content,
  twoCol,
  threeCol,
  imageLeft,
  imageRight,
  hero,
  fullImage,
  cover,
  section,
  chapter,
  closing,
  author,
  titleOnly,
  agenda,
  executiveSummary,
  compare,
  stats,
  bigNumber,
  quote,
  timeline,
  roadmap,
  qAndA,
  oneThirdLeft,
  oneThirdRight,
  twoThirdsLeft,
  twoThirdsRight,
  splitVertical,
  quad,
  swot,
  iconGrid,
  kpiBand,
  bento,
  pictureFill,
  pictureWithCaption,
  processFlow,
  titleBand,
  calloutBanner,
]

export interface LayoutCatalogEntry extends LayoutMeta {
  name: string
}

/** Metadata of every built-in layout, without the render functions. */
export const layoutCatalog: LayoutCatalogEntry[] = builtInLayouts.map((layout) => {
  // The catalog test fails when a built-in layout ships without metadata.
  if (!layout.meta) throw new Error(`Built-in layout "${layout.name}" has no meta.`)
  return { name: layout.name, ...layout.meta }
})
