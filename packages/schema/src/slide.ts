import { z } from 'zod'
import { ContentBlock } from './block.js'
import { Align, StyleOverrides } from './style.js'

// Structural only. Whether a slide suits its layout (block counts, slot names,
// required images) depends on the registered layouts, including user-defined
// ones, so those rules live in `validateSlide` / `validateDeck` in
// @starside-io/verso-runtime.
export const Slide = z.object({
  // Editor hint only: points at the JSON Schema so editors can autocomplete.
  $schema: z.string().optional(),
  id: z.string().min(1),
  header: z.string().optional(),
  title: z.string().optional(),
  layout: z.string().default('content'),
  // Blocks keyed by the slot names the layout declares (`left`, `image`,
  // `cells`, ...). Preferred over `content` for new slides: the author says
  // where each block goes instead of relying on its position. When `slots` is
  // present it wins and `content` is not rendered.
  slots: z.record(z.string(), z.array(ContentBlock)).optional(),
  // Flat list of blocks. The layout maps them to its slots by position (first
  // half left, second half right, first image is the picture, ...).
  content: z.array(ContentBlock).default([]),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
  annotation: z.string().optional(),
  // Where the facts on this slide come from. Printed as one small line at the
  // bottom of the content area, prefixed with "Source: " unless it already
  // starts with "Source" or "Note". Takes inline formatting.
  source: z.string().optional(),
  // Leave the deck footer (page number, text, logo) off this slide.
  hide_footer: z.boolean().optional(),
  path_include: z.array(z.string()).optional(),
  path_exclude: z.array(z.string()).optional(),
  // When true, this slide is hidden from the auto-built `agenda` layout. Use
  // for housekeeping slides (cover, the agenda itself, closing) so they don't
  // appear in their own table of contents.
  omit_from_agenda: z.boolean().optional(),
  // Only on `agenda` slides: the topic the talk is at. Its 1-based position, or
  // for an auto-built agenda the id of its section or slide. That row is
  // emphasized and the others step back, so the agenda can return between
  // chapters as a tracker.
  agenda_current: z.union([z.number().int().positive(), z.string().min(1)]).optional(),
  // Per-slide transition played in present/speaker mode when this slide
  // becomes active. Free-form string so projects can add custom CSS animations,
  // but the renderer ships these out-of-the-box: "none" (default), "fade",
  // "slide-left", "slide-right", "slide-up", "slide-down", "zoom", "zoom-out",
  // "flip-x", "flip-y", "blur", "pop", "iris", "wipe-right", "wipe-down",
  // "tilt".
  transition: z.string().optional(),
  style_overrides: StyleOverrides.optional(),
  align: Align.optional(),
})

export type Slide = z.infer<typeof Slide>
