import {
  DriverTreeBlock,
  type TreeNode,
  type TreeOperator,
  treeLevels,
} from '@starside-io/verso-schema'
import { defineComponent } from '../define.js'
import { type RawHtml, html, raw } from '../html.js'
import { inline, inlineToPlainText } from '../inline.js'
import { brokenBlock } from './broken.js'
import { textWidth } from './chart/text.js'

const SIGNS: Record<TreeOperator, [sign: string, name: string]> = {
  '+': ['+', 'sum of'],
  '-': ['\u2212', 'difference of'],
  '*': ['\u00d7', 'product of'],
  '/': ['\u00f7', 'ratio of'],
}

/** Sizes of value and delta and the gap between them, as in consulting.css. */
const VALUE = 1.25
const DELTA = 0.88
const GAP = 0.7

/** Width of the widest value and delta side by side, in em of the tree. */
const figuresWidth = (node: TreeNode): number => {
  const { value, delta } = node
  const own =
    value && delta
      ? textWidth(inlineToPlainText(value), VALUE, 650) +
        GAP +
        textWidth(inlineToPlainText(delta), DELTA)
      : 0
  return Math.max(own, ...(node.children ?? []).map(figuresWidth))
}

const hasFigures = (node: TreeNode): boolean => !!(node.value || node.delta)

// Every node is a label over its figures. `figured` keeps the second line in a
// node without any, so that it has the height and structure of its siblings.
const branch = (node: TreeNode, figured: boolean, isRoot = false): RawHtml => {
  const children = node.children ?? []
  const [sign, name] = node.operator ? SIGNS[node.operator] : []
  const figures =
    figured || hasFigures(node)
      ? html`<span class="verso-tree-figures">${html`<span class="verso-tree-value">${node.value ? inline(node.value) : raw('&nbsp;')}</span>`}${node.delta ? html`<span class="verso-tree-delta">${inline(node.delta)}</span>` : ''}</span>`
      : ''
  return html`<li class="verso-tree-branch"><div class="verso-tree-node${isRoot ? ' is-root' : ''}"${
    node.tone ? html` data-tone="${node.tone}"` : ''
  }><span class="verso-tree-label">${inline(node.label)}</span>${figures}</div>${
    children.length > 0
      ? html`<ul class="verso-tree-children">${
          sign && children.length > 1
            ? html`<li class="verso-tree-operator" role="img" aria-label="${name}">${sign}</li>`
            : ''
        }${children.map((c) => branch(c, children.some(hasFigures)))}</ul>`
      : ''
  }</li>`
}

export const DriverTree = defineComponent<DriverTreeBlock>({
  name: 'driver-tree',
  render: (props) => {
    const parsed = DriverTreeBlock.safeParse(props)
    if (!parsed.success) return brokenBlock('driver tree', parsed.error)
    const { root } = parsed.data
    return html`<div class="verso-tree"><ul class="verso-tree-root" style="--levels:${treeLevels(root)};--figures:${Math.ceil(figuresWidth(root) * 105) / 100}em">${branch(root, false, true)}</ul></div>`
  },
})
