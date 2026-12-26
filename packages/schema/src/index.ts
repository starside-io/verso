export {
  ColorRole,
  StyleOverrides,
  Align,
  HorizontalAlign,
  VerticalAlign,
  Tone,
  Variant,
  resolveZoneAlign,
} from './style.js'
export type { ZoneAlign, ResolvedZoneAlign, ZoneAlignDefaults } from './style.js'
export {
  ContentBlock,
  HeadingBlock,
  TextBlock,
  BulletsBlock,
  BulletItem,
  ImageBlock,
  QuoteBlock,
  CodeBlock,
  CalloutBlock,
  AccentBarBlock,
  BadgeBlock,
  DividerBlock,
  EmbedBlock,
  IconBlock,
  ICON_WEIGHTS,
  CardBlock,
  PanelBlock,
  TableColumn,
  TableBlock,
  SvgBlock,
  HtmlBlock,
  CustomBlock,
} from './block.js'
export type { IconWeight } from './block.js'
export { Slide } from './slide.js'
export { Theme, ThemeColors, ThemeFont, ThemeTypography } from './theme.js'
export {
  Manifest,
  PathDef,
  ThemeRef,
  SectionMarker,
  SlideOrderEntry,
  Watermark,
  Footer,
  isSectionMarker,
  slideIdsOf,
} from './manifest.js'
export {
  ChartBlock,
  ChartSeries,
  ChartPoint,
  ChartAxis,
  ChartUnit,
  ChartGrowth,
  CHART_KINDS,
  growthSeries,
} from './chart.js'
export type { ChartKind, ChartValue, ChartAspect } from './chart.js'

export { z } from 'zod'
