import { z } from 'zod'
import { BaseBlock } from './base.js'
import { Tone } from './style.js'

/** Levels a driver tree can show, the root included. */
export const TREE_MAX_LEVELS = 4

/** How the children of a node combine into it: sum, difference, product, ratio. */
export const TREE_OPERATORS = ['+', '-', '*', '/'] as const
export type TreeOperator = (typeof TREE_OPERATORS)[number]

export interface TreeNode {
  label: string
  value?: string
  /** The change, written the way it should read: "+4%", "-$0.48". */
  delta?: string
  tone?: Tone
  operator?: TreeOperator
  children?: TreeNode[]
}
export const TreeNode: z.ZodType<TreeNode> = z.lazy(() =>
  z
    .object({
      label: z.string(),
      value: z.string().optional(),
      delta: z.string().optional(),
      tone: Tone.optional(),
      operator: z.enum(TREE_OPERATORS).optional(),
      children: z.array(TreeNode).optional(),
    })
    .strict(),
)

/** Number of levels from this node down, itself included. */
export const treeLevels = (node: TreeNode): number =>
  1 + Math.max(0, ...(node.children ?? []).map(treeLevels))

// Driver tree: a metric broken down from left to right into what drives it.
export const DriverTreeBlock = BaseBlock.extend({
  type: z.literal('driver-tree'),
  root: TreeNode.superRefine((root, ctx) => {
    const levels = treeLevels(root)
    if (levels > TREE_MAX_LEVELS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `the tree has ${levels} levels, but at most ${TREE_MAX_LEVELS} fit on a slide`,
      })
    }
  }),
})
export type DriverTreeBlock = z.infer<typeof DriverTreeBlock>
