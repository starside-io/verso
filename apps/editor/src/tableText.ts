// Text form of table data for the inspector: one row per line, cells separated
// by "|". A literal pipe is written "\|" and a line break inside a cell "\n".

export type TableColumn = string | { label: string; align?: string; width?: string }

const formatRow = (cells: string[]): string =>
  cells.map((c) => String(c).replace(/\|/g, '\\|').replace(/\n/g, '\\n')).join(' | ')

const parseRow = (line: string): string[] =>
  line.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|').replace(/\\n/g, '\n'))

export const formatRows = (rows: string[][]): string => rows.map(formatRow).join('\n')

export const parseRows = (text: string): string[][] =>
  text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map(parseRow)

export const formatColumns = (columns: TableColumn[]): string =>
  formatRow(columns.map((c) => (typeof c === 'string' ? c : c.label)))

/** Labels come from the text, alignment and width from the previous columns. */
export const parseColumns = (text: string, previous: TableColumn[]): TableColumn[] => {
  if (text.trim() === '') return []
  return parseRow(text.replace(/\n/g, ' ')).map((label, i) => {
    const old = previous[i]
    return typeof old === 'object' ? { ...old, label } : label
  })
}
