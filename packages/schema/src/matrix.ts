import { z } from 'zod'
import { BaseBlock } from './base.js'

// One axis of a 2x2. `low` and `high` name its ends, "Low" and "High" when left
// out. The horizontal axis runs left to right, the vertical one bottom to top.
export const MatrixAxis = z
  .object({ label: z.string(), low: z.string().optional(), high: z.string().optional() })
  .strict()
export type MatrixAxis = z.infer<typeof MatrixAxis>

// `x` and `y` run from 0 (the low end) to 1 (the high end). 0.5 is the line
// between two quadrants.
export const MatrixItem = z
  .object({
    label: z.string(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    highlight: z.boolean().optional(),
  })
  .strict()
export type MatrixItem = z.infer<typeof MatrixItem>

// 2x2 matrix: items placed by judgement on two axes. Use a scatter chart when
// the positions are measured values.
export const MatrixBlock = BaseBlock.extend({
  type: z.literal('matrix'),
  x_axis: MatrixAxis,
  y_axis: MatrixAxis,
  quadrants: z
    .object({
      top_left: z.string().optional(),
      top_right: z.string().optional(),
      bottom_left: z.string().optional(),
      bottom_right: z.string().optional(),
    })
    .strict()
    .optional(),
  items: z.array(MatrixItem).min(1),
})
export type MatrixBlock = z.infer<typeof MatrixBlock>
