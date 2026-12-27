import type { TableBlock, TableColumn } from '@starside-io/verso-schema'
import { cssLength } from '../css-value.js'
import { defineComponent } from '../define.js'
import { isHarveyBall } from '../harvey.js'
import { html, raw } from '../html.js'
import { inline } from '../inline.js'

type Align = 'left' | 'center' | 'right'

// "1,234", "$4.2M", "(12.5%)", "+3 pts", "2.4x", "~15", "EUR 1.2bn"
const NUMERIC =
  /^[(~<>≈]?\s*[+\-\u2212]?\s*([$€£¥₹]|[A-Z]{3}\s)?\s*[+\-\u2212]?\d[\d.,'\s]*\s*(%|‰|x|bps|pp|pts?|[kmbt]|mn|bn|tn)?\s*\)?$/i
// Cells that say "no value" do not count for or against a numeric column.
const PLACEHOLDER = /^(-|n\/?a|tbd|\.{2,3})?$/i

const plain = (cell: string): string => cell.replace(/\*\*|~~|==|[*_`]/g, '').trim()

/** A number, or a stack of numbers on lines of their own. */
export const isNumericCell = (cell: string): boolean => {
  const lines = plain(cell).split('\n')
  const figures = lines.map((l) => l.trim()).filter((l) => !PLACEHOLDER.test(l))
  return figures.length > 0 && figures.every((l) => NUMERIC.test(l))
}

// In a right-aligned column figures line up digit under digit, so every number
// in it gets tabular spacing, bold and "6.5 days" included. Only the digits
// themselves: applied to a whole cell it also pulls hyphens and signs apart. In
// a left-aligned column nothing lines up, and a tabular 1 would sit indented.
const cellHtml = (cell: string, align: Align) => {
  const value = inline(cell)
  if (align !== 'right') return value
  return raw(
    value.value.replace(/<[^>]*>|&[^;\s]+;|\d[\d.,\u2019]*/g, (run) =>
      /^\d/.test(run) ? `<span class="verso-digits">${run}</span>` : run,
    ),
  )
}

const columnParts = (c: TableColumn | undefined) => {
  if (c === undefined) return { label: '' }
  return typeof c === 'object' ? c : { label: String(c) }
}

// The first column names the rows, so it stays left even when it holds years
// or ids. Other columns align as a whole: mixing alignments inside one column
// makes the figures impossible to scan. Harvey balls sit centred under their label.
const autoAlign = (col: number, rows: string[][]): Align => {
  if (col === 0) return 'left'
  const cells = rows.map((r) => r[col] ?? '').filter((c) => !PLACEHOLDER.test(plain(c)))
  if (cells.filter(isHarveyBall).length > cells.length / 2) return 'center'
  const numeric = cells.filter(isNumericCell).length
  return numeric > cells.length / 2 ? 'right' : 'left'
}

export const Table = defineComponent<TableBlock>({
  name: 'table',
  render: (props) => {
    // Blocks that fail the schema still reach the renderer through the custom
    // block fallback, so tolerate missing arrays and non-string cells.
    const rows = (Array.isArray(props.rows) ? props.rows : []).map((r) =>
      (Array.isArray(r) ? r : []).map((c) => String(c ?? '')),
    )
    const declared = Array.isArray(props.columns) ? props.columns : []
    const count = Math.max(declared.length, ...rows.map((r) => r.length))
    const columns = Array.from({ length: count }, (_, i) => {
      const { label, ...rest } = columnParts(declared[i])
      const explicit = 'align' in rest ? rest.align : undefined
      return {
        label,
        align: explicit ?? autoAlign(i, rows),
        width: cssLength('width' in rest ? rest.width : undefined),
      }
    })
    const hotRows = new Set(props.highlight_rows ?? [])
    const hotCols = new Set(props.highlight_columns ?? [])
    const lastRow = rows.length - 1
    // Color that reaches the left or right edge of the table.
    const banded = hotRows.size > 0 || !!props.zebra || hotCols.has(0) || hotCols.has(count - 1)

    const colgroup = columns.some((c) => c.width)
      ? html`<colgroup>${columns.map((c) =>
          c.width ? html`<col style="width:${c.width}">` : html`<col>`,
        )}</colgroup>`
      : ''
    const colClass = (i: number): string => (hotCols.has(i) ? 'is-highlight-col' : '')

    const head = columns.some((c) => c.label)
      ? html`<thead><tr>${columns.map(
          (c, i) =>
            html`<th scope="col" data-align="${c.align}" class="${colClass(i)}">${inline(c.label)}</th>`,
        )}</tr></thead>`
      : ''

    const body = rows.map((row, r) => {
      const cls = [
        hotRows.has(r) ? 'is-highlight-row' : '',
        props.total_row && r === lastRow ? 'is-total-row' : '',
      ]
        .filter(Boolean)
        .join(' ')
      const cells = columns.map((c, i) => {
        const value = cellHtml(row[i] ?? '', c.align)
        return i === 0
          ? html`<th scope="row" data-align="${c.align}" class="${colClass(i)}">${value}</th>`
          : html`<td data-align="${c.align}" class="${colClass(i)}">${value}</td>`
      })
      return html`<tr class="${cls}">${cells}</tr>`
    })

    return html`<table class="verso-table" data-density="${props.density ?? 'normal'}" data-zebra="${props.zebra ? 'true' : 'false'}"${banded ? raw(' data-banded') : ''}>${
      props.caption ? html`<caption>${inline(props.caption)}</caption>` : ''
    }${colgroup}${head}<tbody>${body}</tbody></table>`
  },
})
