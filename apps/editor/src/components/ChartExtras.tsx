import type { ChartBlock } from '@starside-io/verso-schema'
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import {
  EXTRA_KINDS,
  type ExtraKey,
  type ExtraRows,
  MAX_ROWS,
  type RowProblem,
  applyRows,
  forecastOptions,
  newGrowthRow,
  newLineRow,
  setForecast,
  toRows,
} from '../chartExtras'

const TONES = ['primary', 'secondary', 'accent', 'muted', 'surface'] as const

interface Props {
  block: ChartBlock
  onChange: (next: ChartBlock) => void
}

const Pick = ({
  label,
  value,
  options,
  none,
  onPick,
}: {
  label: string
  value: string
  options: readonly string[]
  /** Text of the empty choice. Without it a value is required. */
  none?: string
  onPick: (value: string) => void
}) => (
  <select
    class="form-input"
    aria-label={label}
    title={label}
    value={value}
    onChange={(e) => onPick(e.currentTarget.value)}
  >
    {none !== undefined && <option value="">{none}</option>}
    {options.map((o) => (
      <option value={o} key={o}>
        {o}
      </option>
    ))}
  </select>
)

/**
 * Rows that are added, edited and removed one by one. What is typed stays in the
 * form while it is not valid yet, and is dropped when the chart changes from
 * elsewhere (undo, JSON panel, another kind).
 */
const RowList = <K extends ExtraKey>({
  block,
  onChange,
  field,
  title,
  noun,
  hint,
  create,
  children,
}: Props & {
  field: K
  title: string
  noun: string
  hint: string
  create: () => ExtraRows[K][number]
  children: (
    row: ExtraRows[K][number],
    set: (patch: Partial<ExtraRows[K][number]>) => void,
    name: string,
  ) => ComponentChildren
}) => {
  type Row = ExtraRows[K][number]
  const saved = JSON.stringify(block[field] ?? null)
  const [draft, setDraft] = useState<{
    rows: Row[]
    saved: string
    problems: RowProblem[]
  } | null>(null)
  const live = draft?.saved === saved ? draft : null
  const rows = live?.rows ?? (toRows(block, field) as Row[])
  const problems = live?.problems ?? []

  const update = (next: Row[]) => {
    const applied = applyRows(block, field, next as ExtraRows[K])
    if ('problems' in applied) {
      setDraft({ rows: next, saved, problems: applied.problems })
      return
    }
    setDraft({
      rows: next,
      saved: JSON.stringify(applied.block[field] ?? null),
      problems: [],
    })
    onChange(applied.block)
  }
  const general = problems.filter((p) => p.row === null)

  return (
    <div class="form-row" data-chart-rows={field}>
      <span class="form-label">{title}</span>
      {rows.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity, every edit rewrites the list
        <div class="chart-row" key={`${field}-${i}`}>
          <div class="chart-row-fields">
            {children(
              row,
              (patch) => update(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))),
              `${noun} ${i + 1}`,
            )}
          </div>
          <button
            type="button"
            class="form-icon-btn"
            title={`Remove ${noun.toLowerCase()} ${i + 1}`}
            onClick={() => update(rows.filter((_, j) => j !== i))}
          >
            ×
          </button>
          {problems
            .filter((p) => p.row === i)
            .map((p) => (
              <p class="form-error" key={p.message}>
                Not applied. {p.message}
              </p>
            ))}
        </div>
      ))}
      {general.map((p) => (
        <p class="form-error" key={p.message}>
          Not applied. {p.message}
        </p>
      ))}
      {rows.length < MAX_ROWS && (
        <button type="button" class="form-add-btn" onClick={() => update([...rows, create()])}>
          + {noun}
        </button>
      )}
      {rows.length > 0 && <p class="form-note">{hint}</p>}
    </div>
  )
}

/** Reference lines, forecast and growth, for the kinds of chart that have them. */
export const ChartExtras = ({ block, onChange }: Props) => {
  const has = (field: keyof typeof EXTRA_KINDS) =>
    (EXTRA_KINDS[field] as string[]).includes(block.kind)
  const categories = block.categories ?? []
  const seriesNames = (block.series ?? []).map((s) => s.name).filter(Boolean)
  return (
    <>
      {has('reference_lines') && (
        <RowList
          block={block}
          onChange={onChange}
          field="reference_lines"
          title="Reference lines"
          noun="Reference line"
          hint="A dashed line for a target, budget or break-even. The value is printed after the label."
          create={() => newLineRow(block)}
        >
          {(row, set, name) => (
            <>
              <input
                class="form-input"
                type="number"
                step="any"
                aria-label={`${name} value`}
                placeholder="Value"
                value={row.value}
                onInput={(e) => set({ value: e.currentTarget.value })}
              />
              <input
                class="form-input"
                type="text"
                aria-label={`${name} label`}
                placeholder="Label, such as Target"
                value={row.label}
                onInput={(e) => set({ label: e.currentTarget.value })}
              />
              <Pick
                label={`${name} tone`}
                value={row.tone}
                options={TONES}
                none="Default tone"
                onPick={(tone) => set({ tone })}
              />
            </>
          )}
        </RowList>
      )}
      {has('forecast_from') && forecastOptions(block).length > 0 && (
        <div class="form-row">
          <span class="form-label">Forecast starts at</span>
          <Pick
            label="Forecast starts at"
            value={block.forecast_from ?? ''}
            options={forecastOptions(block)}
            none="No forecast"
            onPick={(from) => onChange(setForecast(block, from))}
          />
        </div>
      )}
      {has('growth') && categories.length > 1 && (
        <RowList
          block={block}
          onChange={onChange}
          field="growth"
          title="Growth"
          noun="Growth bracket"
          hint="Without a label it shows the percent change, or the yearly rate between two years."
          create={() => newGrowthRow(block)}
        >
          {(row, set, name) => (
            <>
              <Pick
                label={`${name} from`}
                value={row.from}
                options={categories}
                onPick={(from) => set({ from })}
              />
              <Pick
                label={`${name} to`}
                value={row.to}
                options={categories}
                onPick={(to) => set({ to })}
              />
              <input
                class="form-input"
                type="text"
                aria-label={`${name} label`}
                placeholder="Label (automatic)"
                value={row.label}
                onInput={(e) => set({ label: e.currentTarget.value })}
              />
              {seriesNames.length > 1 && (
                <Pick
                  label={`${name} series`}
                  value={row.series}
                  options={seriesNames}
                  none="Automatic series"
                  onPick={(series) => set({ series })}
                />
              )}
            </>
          )}
        </RowList>
      )}
    </>
  )
}
