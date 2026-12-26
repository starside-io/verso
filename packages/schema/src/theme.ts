import { z } from 'zod'

export const ThemeColors = z.object({
  primary: z.string(),
  secondary: z.string(),
  classic: z.string(),
  accent: z.string().optional(),
  surface: z.string().optional(),
  muted: z.string().optional(),
  background: z.string().optional(),
  foreground: z.string().optional(),
})
export type ThemeColors = z.infer<typeof ThemeColors>

// Font families are plain CSS font-family values ("Inter", "Georgia, serif").
// The runtime appends a system fallback, so a single name is enough. A family
// that is not installed everywhere needs an entry in `fonts`.
export const ThemeTypography = z.object({
  heading: z.string().optional(),
  body: z.string().optional(),
  mono: z.string().optional(),
  // CSS font weight of titles and headings. Default 600.
  heading_weight: z.number().int().min(100).max(900).optional(),
  // Multiplies every type size. Use it to compensate for a typeface that runs
  // small or large, not to squeeze in more text. Default 1.
  scale: z.number().min(0.8).max(1.25).optional(),
})
export type ThemeTypography = z.infer<typeof ThemeTypography>

// One font file, emitted as an @font-face rule. `src` is a URL or a path
// relative to the project ("assets/brand.woff2"); exports embed project files.
export const ThemeFont = z.object({
  family: z.string().min(1),
  src: z.string().min(1),
  // A single weight (600) or, for variable fonts, a range ("100 900").
  weight: z.union([z.number().int(), z.string()]).optional(),
  style: z.enum(['normal', 'italic']).optional(),
})
export type ThemeFont = z.infer<typeof ThemeFont>

export const Theme = z.object({
  // Editor hint only: points at the JSON Schema so editors can autocomplete.
  $schema: z.string().optional(),
  name: z.string().min(1),
  colors: ThemeColors,
  typography: ThemeTypography.optional(),
  // Corner radius of cards, tiles and images in canvas pixels. 0 is square.
  radius: z.number().min(0).max(48).optional(),
  fonts: z.array(ThemeFont).optional(),
})
export type Theme = z.infer<typeof Theme>
