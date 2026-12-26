import type { BlockCatalogEntry, BlockField, LayoutSlotDef } from '@starside-io/verso-runtime'
import { slotCount } from '../src/commands/layouts.js'
import type { IssueCode } from '../src/issue-codes.js'

const LINE_WIDTH = 100

/** JSON with short arrays and objects on one line, so examples stay readable. */
export const compactJson = (value: unknown, indent = 0): string => {
  const inline = inlineJson(value)
  if (typeof value !== 'object' || value === null || indent + inline.length <= LINE_WIDTH) {
    return inline
  }
  const pad = ' '.repeat(indent + 2)
  const isList = Array.isArray(value)
  const lines = isList
    ? value.map((v) => pad + compactJson(v, indent + 2))
    : Object.entries(value).map(
        ([k, v]) => `${pad}${JSON.stringify(k)}: ${compactJson(v, indent + 2)}`,
      )
  const [open, close] = isList ? '[]' : '{}'
  return `${open}\n${lines.join(',\n')}\n${' '.repeat(indent)}${close}`
}

const inlineJson = (value: unknown): string => {
  if (typeof value !== 'object' || value === null) return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(inlineJson).join(', ')}]`
  const entries = Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${inlineJson(v)}`)
  return entries.length ? `{ ${entries.join(', ')} }` : '{}'
}

export const jsonFence = (value: unknown): string => `\`\`\`json\n${compactJson(value)}\n\`\`\``

const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ')

export const table = (head: string[], rows: string[][]): string =>
  [head, head.map(() => '---'), ...rows]
    .map((cells) => `| ${cells.map(cell).join(' | ')} |`)
    .join('\n')

export const slotTable = (slots: readonly LayoutSlotDef[]): string =>
  slots.length === 0
    ? 'No slots. The title is the content.'
    : table(
        ['Slot', 'Blocks', 'Accepts', 'What goes in'],
        slots.map((s) => [
          `\`${s.name}\``,
          slotCount(s),
          s.accepts ? s.accepts.map((t) => `\`${t}\``).join(', ') : 'any',
          s.description,
        ]),
      )

export const fieldTable = (fields: readonly BlockField[]): string =>
  table(
    ['Field', 'Type', 'Default', 'Notes'],
    fields.map((f) => [
      `\`${f.name}\``,
      `\`${f.type}\``,
      f.required ? 'required' : f.default === undefined ? '' : `\`${JSON.stringify(f.default)}\``,
      f.description,
    ]),
  )

/** One documented block, as `level` headings. */
export const blockSection = (block: BlockCatalogEntry, level: number): string =>
  [
    `${'#'.repeat(level)} \`${block.type}\``,
    block.description,
    `**Use it for:** ${block.whenToUse}  \n**Avoid when:** ${block.avoidWhen}`,
    fieldTable(block.fields),
    ...block.examples.map(jsonFence),
  ].join('\n\n')

export const issueTable = (issues: readonly IssueCode[]): string =>
  table(
    ['Code', 'Meaning', 'Fix'],
    issues.map((i) => [`\`${i.code}\``, i.meaning, i.fix]),
  )
