import { useState } from 'preact/hooks'
import { type FieldDef, getField, isOn, setField } from '../fields'
import { manifest } from '../state'

const COLOR_ROLES = [
  'primary',
  'secondary',
  'accent',
  'classic',
  'surface',
  'muted',
  'background',
  'foreground',
] as const

const HEX = /^#[0-9a-f]{6}$/i

const splitList = (text: string): string[] =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

/** Comma separated input. Keeps the text as typed while it means the same list. */
const ListInput = ({
  value,
  placeholder,
  onChange,
}: {
  value: string[]
  placeholder?: string
  onChange: (next: string[]) => void
}) => {
  const [draft, setDraft] = useState(value.join(', '))
  const same = splitList(draft).join('\n') === value.join('\n')
  return (
    <input
      class="form-input"
      type="text"
      value={same ? draft : value.join(', ')}
      placeholder={placeholder}
      onInput={(e) => {
        const text = e.currentTarget.value
        setDraft(text)
        onChange(splitList(text))
      }}
    />
  )
}

const PathChecks = ({
  value,
  onChange,
}: {
  value: string[]
  onChange: (next: string[]) => void
}) => {
  const paths = Object.entries(manifest.value?.paths ?? {})
  if (paths.length === 0) return <span class="form-note">The deck has no paths.</span>
  return (
    <div class="form-checks">
      {paths.map(([id, def]) => (
        <label key={id} class="form-check">
          <input
            type="checkbox"
            checked={value.includes(id)}
            onChange={(e) =>
              onChange(e.currentTarget.checked ? [...value, id] : value.filter((v) => v !== id))
            }
          />
          {def.label}
        </label>
      ))}
    </div>
  )
}

const ColorInputs = ({
  value,
  onChange,
}: {
  value: Record<string, string>
  onChange: (next: Record<string, string>) => void
}) => {
  const set = (role: string, color: string) => {
    const { [role]: _old, ...rest } = value
    onChange(color ? { ...rest, [role]: color } : rest)
  }
  return (
    <div class="color-fields">
      {COLOR_ROLES.map((role) => {
        const color = value[role] ?? ''
        return (
          <div class="color-field" key={role}>
            <input
              type="color"
              class={`color-field-swatch${color ? '' : ' is-unset'}`}
              value={HEX.test(color) ? color : '#808080'}
              aria-label={`Pick ${role}`}
              onChange={(e) => set(role, e.currentTarget.value)}
            />
            <input
              type="text"
              class="form-input"
              value={color}
              placeholder={role}
              aria-label={role}
              title={role}
              onChange={(e) => set(role, e.currentTarget.value.trim())}
            />
          </div>
        )
      })}
    </div>
  )
}

interface FieldsProps<T> {
  defs: FieldDef[]
  target: T
  onChange: (next: T) => void
  /** Report text when the input loses focus instead of on every key. */
  lazy?: boolean
}

export const Fields = <T extends object>({ defs, target, onChange, lazy }: FieldsProps<T>) => (
  <>
    {defs.map((def) => {
      const value = getField(target, def.path)
      const set = (next: unknown) => onChange(setField(target, def.path, next))
      const key = def.path.join('.')
      if (def.kind === 'toggle') {
        return (
          <label class="form-check" key={key}>
            <input
              type="checkbox"
              data-field={key}
              checked={isOn(target, def)}
              onChange={(e) => set(e.currentTarget.checked || (def.implied ? false : undefined))}
            />
            {def.label}
          </label>
        )
      }
      const single = def.kind !== 'paths' && def.kind !== 'colors'
      const onText = (e: { currentTarget: HTMLInputElement }) => set(e.currentTarget.value.trim())
      const Row = single ? 'label' : 'div'
      return (
        <Row class="form-row" key={key}>
          <span class="form-label">{def.label}</span>
          {def.kind === 'text' && (
            <input
              class="form-input"
              type="text"
              data-field={key}
              value={(value as string) ?? ''}
              placeholder={def.placeholder}
              {...(lazy
                ? { onChange: onText }
                : {
                    onInput: (e: { currentTarget: HTMLInputElement }) => set(e.currentTarget.value),
                  })}
            />
          )}
          {def.kind === 'number' && (
            <input
              class="form-input"
              type="number"
              data-field={key}
              value={(value as number) ?? ''}
              placeholder={def.placeholder}
              min={def.min}
              max={def.max}
              step={def.step}
              // On every key a half-typed number would be out of range.
              onChange={(e) => {
                const n = e.currentTarget.valueAsNumber
                const { min = Number.NEGATIVE_INFINITY, max = Number.POSITIVE_INFINITY } = def
                set(Number.isNaN(n) ? undefined : Math.min(max, Math.max(min, n)))
              }}
            />
          )}
          {def.kind === 'select' && (
            <select
              class="form-input"
              data-field={key}
              value={(value as string) ?? ''}
              onChange={(e) => set(e.currentTarget.value)}
            >
              {def.options?.map(([option, label]) => (
                <option value={option} key={option}>
                  {label}
                </option>
              ))}
            </select>
          )}
          {def.kind === 'textarea' && (
            <textarea
              class="form-input form-textarea"
              rows={3}
              value={(value as string) ?? ''}
              placeholder={def.placeholder}
              onInput={(e) => set(e.currentTarget.value)}
            />
          )}
          {def.kind === 'list' && (
            <ListInput
              value={(value as string[]) ?? []}
              placeholder={def.placeholder}
              onChange={set}
            />
          )}
          {def.kind === 'paths' && <PathChecks value={(value as string[]) ?? []} onChange={set} />}
          {def.kind === 'colors' && (
            <ColorInputs value={(value as Record<string, string>) ?? {}} onChange={set} />
          )}
          {def.hint && <span class="form-note">{def.hint}</span>}
        </Row>
      )
    })}
  </>
)
