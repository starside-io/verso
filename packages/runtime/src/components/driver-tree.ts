import {
  DriverTreeBlock,
  type TreeNode,
  type TreeOperator,
  treeLevels,
} from '@starside-io/verso-schema'
import { defineComponent } from '../define.js'
import { type RawHtml, html } from '../html.js'
import { inline } from '../inline.js'
import { brokenBlock } from './broken.js'

const SIGNS: Record<TreeOperator, [sign: string, name: string]> = {
  '+': ['+', 'sum of'],
  '-': ['\u2212', 'difference of'],
  '*': ['\u00d7', 'product of'],
  '/': ['\u00f7', 'ratio of'],
}

const branch = (node: TreeNode, isRoot = false): RawHtml => {
  const children = node.children ?? []
  const [sign, name] = node.operator ? SIGNS[node.operator] : []
  const figures =
    node.value || node.delta
      ? html`<span class="verso-tree-figures">${
          node.value ? html`<span class="verso-tree-value">${inline(node.value)}</span>` : ''
        }${node.delta ? html`<span class="verso-tree-delta">${inline(node.delta)}</span>` : ''}</span>`
      : ''
  return html`<li class="verso-tree-branch"><div class="verso-tree-node${isRoot ? ' is-root' : ''}"${
    node.tone ? html` data-tone="${node.tone}"` : ''
  }><span class="verso-tree-label">${inline(node.label)}</span>${figures}</div>${
    children.length > 0
      ? html`<ul class="verso-tree-children">${
          sign && children.length > 1
            ? html`<li class="verso-tree-operator" role="img" aria-label="${name}">${sign}</li>`
            : ''
        }${children.map((c) => branch(c))}</ul>`
      : ''
  }</li>`
}

export const DriverTree = defineComponent<DriverTreeBlock>({
  name: 'driver-tree',
  render: (props) => {
    const parsed = DriverTreeBlock.safeParse(props)
    if (!parsed.success) return brokenBlock('driver tree', parsed.error)
    const { root } = parsed.data
    return html`<div class="verso-tree"><ul class="verso-tree-root" style="--levels:${treeLevels(root)}">${branch(root, true)}</ul></div>`
  },
})
