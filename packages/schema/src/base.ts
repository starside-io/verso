import { z } from 'zod'
import { Align, StyleOverrides } from './style.js'

/** The fields every content block accepts. */
export const BaseBlock = z.object({
  id: z.string().optional(),
  path_include: z.array(z.string()).optional(),
  path_exclude: z.array(z.string()).optional(),
  style_overrides: StyleOverrides.optional(),
  align: Align.optional(),
})
