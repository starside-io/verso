import {
  type ContentBlock,
  type DriverTreeBlock,
  type GanttBlock,
  type MatrixAxis,
  type MatrixBlock,
  TREE_OPERATORS,
  type TreeOperator,
} from '@starside-io/verso-schema'
import { useRef, useState } from 'preact/hooks'
import { formatItems, parseItems, parsePosition } from '../consultingText'
import { formatColumns, parseRows } from '../tableText'

// Inspector forms of the matrix, gantt and driver-tree blocks. Plain fields are
// inputs, nested lists are edited as text or JSON.

interface Props<T> {
  block: T
  onChange: (next: ContentBlock) => void
}

const Field = ({
  label,
  value,
  onInput,
}: { label: string; value: string | undefined; onInput: (v: string) => void }) => (
  <label class="form-row">
    <span class="form-label">{label}</span>
    <input
      class="form-input"
      type="text"
      value={value ?? ''}
      onInput={(e) => onInput(e.currentTarget.value)}
    />
  </label>
)

/**
 * Textarea over a structured value. What was typed stays as it is, also while it
 * cannot be read yet, until the block changes from outside (undo, JSON panel).
 */
const ValueArea = <T,>({
  label,
  value,
  format,
  parse,
  onChange,
  rows,
}: {
  label: string
  value: T
  format: (v: T) => string
  /** Throws when the text cannot be read. */
  parse: (text: string) => T
  onChange: (v: T) => void
  rows: number
}) => {
  const current = format(value)
  const written = useRef(current)
  const [draft, setDraft] = useState(current)
  const [problem, setProblem] = useState('')
  const isOwn = written.current === current
  const shown = isOwn ? draft : current
  return (
    <>
      <label class="form-row">
        <span class="form-label">{label}</span>
        <textarea
          class="form-input form-textarea form-mono"
          value={shown}
          rows={rows}
          spellcheck={false}
          wrap="off"
          onInput={(e) => {
            const text = e.currentTarget.value
            setDraft(text)
            written.current = current
            try {
              const next = parse(text)
              setProblem('')
              written.current = format(next)
              onChange(next)
            } catch (err) {
              setProblem((err as Error).message)
            }
          }}
        />
      </label>
      {isOwn && problem && (
        <p class="form-hint" role="alert">
          Not saved yet: {problem}
        </p>
      )}
    </>
  )
}

const formatJson = (v: unknown): string => JSON.stringify(v ?? [], null, 2)
const parseList = <T,>(text: string): T[] => {
  const value = JSON.parse(text.trim() || '[]')
  if (!Array.isArray(value)) throw new Error('the text has to be a list in square brackets.')
  return value as T[]
}

const AxisFields = ({
  name,
  axis,
  onChange,
}: { name: string; axis: MatrixAxis | undefined; onChange: (next: MatrixAxis) => void }) => {
  const base = { ...axis, label: axis?.label ?? '' }
  return (
    <>
      <Field
        label={`${name} axis`}
        value={base.label}
        onInput={(v) => onChange({ ...base, label: v })}
      />
      <Field
        label={`${name} axis, low end`}
        value={base.low}
        onInput={(v) => onChange({ ...base, low: v || undefined })}
      />
      <Field
        label={`${name} axis, high end`}
        value={base.high}
        onInput={(v) => onChange({ ...base, high: v || undefined })}
      />
    </>
  )
}

const QUADRANTS = [
  ['top_left', 'Quadrant top left'],
  ['top_right', 'Quadrant top right'],
  ['bottom_left', 'Quadrant bottom left'],
  ['bottom_right', 'Quadrant bottom right'],
] as const

export const MatrixForm = ({ block, onChange }: Props<MatrixBlock>) => {
  const set = (patch: Partial<MatrixBlock>) => onChange({ ...block, ...patch })
  return (
    <>
      <AxisFields name="Horizontal" axis={block.x_axis} onChange={(x_axis) => set({ x_axis })} />
      <AxisFields name="Vertical" axis={block.y_axis} onChange={(y_axis) => set({ y_axis })} />
      {QUADRANTS.map(([key, label]) => (
        <Field
          key={key}
          label={label}
          value={block.quadrants?.[key]}
          onInput={(v) => set({ quadrants: { ...block.quadrants, [key]: v || undefined } })}
        />
      ))}
      <ValueArea
        label="Items"
        value={block.items ?? []}
        format={formatItems}
        parse={parseItems}
        onChange={(items) => set({ items })}
        rows={7}
      />
      <p class="form-hint">
        One item per line: <code>label | x | y</code>, both from 0 to 1. Add{' '}
        <code>| highlight</code> to the one the title is about.
      </p>
    </>
  )
}

export const GanttForm = ({ block, onChange }: Props<GanttBlock>) => {
  const set = (patch: Partial<GanttBlock>) => onChange({ ...block, ...patch })
  const columns = block.columns ?? []
  return (
    <>
      <ValueArea
        label="Time scale"
        value={columns}
        format={formatColumns as (v: string[]) => string}
        parse={(text) => (parseRows(text)[0] ?? []).filter((c) => c !== '')}
        onChange={(next) => set({ columns: next })}
        rows={2}
      />
      <ValueArea
        label="Workstreams"
        value={block.workstreams ?? []}
        format={formatJson}
        parse={(text) => parseList<GanttBlock['workstreams'][number]>(text)}
        onChange={(workstreams) => set({ workstreams })}
        rows={16}
      />
      <p class="form-hint">
        Columns are separated by <code>|</code>. In the workstreams <code>start</code>,{' '}
        <code>end</code> and <code>at</code> take the name of a column or a number of columns from
        the left, such as <code>1.5</code>.
      </p>
      <Field
        label="Today marker at"
        value={block.today ? String(block.today.at) : ''}
        onInput={(v) =>
          set({
            today: v.trim() ? { ...block.today, at: parsePosition(v, columns) } : undefined,
          })
        }
      />
      {block.today && (
        <Field
          label="Today label"
          value={block.today.label}
          onInput={(v) => set({ today: block.today && { ...block.today, label: v || undefined } })}
        />
      )}
      <ValueArea
        label="Legend"
        value={block.legend ?? []}
        format={formatJson}
        parse={(text) => parseList<NonNullable<GanttBlock['legend']>[number]>(text)}
        onChange={(legend) => set({ legend: legend.length > 0 ? legend : undefined })}
        rows={5}
      />
    </>
  )
}

const OPERATOR_NAMES: Record<TreeOperator, string> = {
  '+': 'Sum (+)',
  '-': 'Difference (-)',
  '*': 'Product (x)',
  '/': 'Ratio (/)',
}

export const DriverTreeForm = ({ block, onChange }: Props<DriverTreeBlock>) => {
  const root = block.root ?? { label: '' }
  const set = (patch: Partial<DriverTreeBlock['root']>) =>
    onChange({ ...block, root: { ...root, ...patch } })
  return (
    <>
      <Field label="Metric" value={root.label} onInput={(v) => set({ label: v })} />
      <Field label="Value" value={root.value} onInput={(v) => set({ value: v || undefined })} />
      <Field label="Change" value={root.delta} onInput={(v) => set({ delta: v || undefined })} />
      <label class="form-row">
        <span class="form-label">Drivers combine as</span>
        <select
          class="form-input"
          value={root.operator ?? ''}
          onChange={(e) =>
            set({ operator: (e.currentTarget.value || undefined) as TreeOperator | undefined })
          }
        >
          <option value="">(not shown)</option>
          {TREE_OPERATORS.map((o) => (
            <option key={o} value={o}>
              {OPERATOR_NAMES[o]}
            </option>
          ))}
        </select>
      </label>
      <ValueArea
        label="Drivers"
        value={root.children ?? []}
        format={formatJson}
        parse={(text) => parseList<DriverTreeBlock['root']>(text)}
        onChange={(children) => set({ children })}
        rows={18}
      />
      <p class="form-hint">
        Every driver takes <code>label</code>, <code>value</code>, <code>delta</code>,{' '}
        <code>tone</code>, <code>operator</code> and its own <code>children</code>.
      </p>
    </>
  )
}
