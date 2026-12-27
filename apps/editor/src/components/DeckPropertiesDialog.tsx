import { Manifest } from '@starside-io/verso-schema'
import { useEffect, useRef, useState } from 'preact/hooks'
import { DECK_FIELDS, FOOTER_FIELDS, cleanFooter } from '../fields'
import { convertDeck, convertibleSlides, manifest, updateManifest } from '../state'
import { useEscape } from '../useEscape'
import { Fields } from './Fields'

interface Props {
  open: boolean
  onClose: () => void
}

const BUILT_IN_KEYS = ['date', 'time', 'deckTitle', 'pathId']

interface Row {
  id: number
  key: string
  value: string
}

const isValidKey = (k: string) => /^[a-zA-Z_][\w-]*$/.test(k)

export const DeckPropertiesDialog = ({ open, onClose }: Props) => {
  const m = manifest.value
  const [draft, setDraft] = useState<Manifest | null>(m)
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const mkId = () => ++nextId.current

  useEscape(open, onClose)

  useEffect(() => {
    if (!open || !m) return
    setDraft(m)
    setRows(
      Object.entries(m.variables ?? {}).map(([key, value]) => ({
        id: ++nextId.current,
        key,
        value,
      })),
    )
    setError(null)
    requestAnimationFrame(() => dialogRef.current?.querySelector('input')?.focus())
  }, [open, m])

  if (!open || !m || !draft) return null
  const convertible = convertibleSlides.value.length

  const setRow = (i: number, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  }
  const addRow = () => setRows((rs) => [...rs, { id: mkId(), key: '', value: '' }])
  const deleteRow = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i))

  const save = async () => {
    setError(null)
    const trimmedTitle = (draft.title ?? '').trim()
    if (!trimmedTitle) {
      setError('Title cannot be empty.')
      return
    }
    // Validate keys: non-empty, unique, alphanumeric + underscore + hyphen.
    const seen = new Set<string>()
    const variables: Record<string, string> = {}
    for (const r of rows) {
      const k = r.key.trim()
      if (!k) continue // ignore blank rows
      if (!isValidKey(k)) {
        setError(
          `Variable key "${k}" must start with a letter and contain only letters, digits, _ or -.`,
        )
        return
      }
      if (BUILT_IN_KEYS.includes(k)) {
        setError(`"${k}" is a built-in variable. Pick a different name.`)
        return
      }
      if (seen.has(k)) {
        setError(`Duplicate variable key "${k}".`)
        return
      }
      seen.add(k)
      variables[k] = r.value
    }
    try {
      await updateManifest((cur) =>
        cleanFooter(
          Manifest.parse({
            ...cur,
            ...Object.fromEntries(
              [...DECK_FIELDS, ...FOOTER_FIELDS].map(({ path: [key] }) => [
                key,
                draft[key as keyof Manifest],
              ]),
            ),
            title: trimmedTitle,
            ...(Object.keys(variables).length > 0 ? { variables } : { variables: undefined }),
          }),
        ),
      )
      onClose()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div
      class="export-dialog-backdrop"
      role="presentation"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        ref={dialogRef}
        class="deck-properties"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deck-properties-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <header class="deck-properties-header">
          <h2 id="deck-properties-title">Deck properties</h2>
        </header>

        <div class="deck-properties-body">
          <section class="deck-properties-section">
            <Fields defs={DECK_FIELDS} target={draft} onChange={setDraft} />
          </section>

          <section class="deck-properties-section">
            <header class="deck-properties-subhead">
              <span class="deck-properties-label">Footer</span>
              <span class="deck-properties-hint">
                A row at the bottom of every slide. Covers, section slides and full-bleed pictures
                leave it out.
              </span>
            </header>
            <Fields defs={FOOTER_FIELDS} target={draft} onChange={setDraft} />
          </section>

          <section class="deck-properties-section">
            <header class="deck-properties-subhead">
              <span class="deck-properties-label">Variables</span>
              <span class="deck-properties-hint">
                Reference as <code>&#123;&#123;key&#125;&#125;</code> in any slide text. Built-in:{' '}
                {BUILT_IN_KEYS.map((k) => (
                  <code key={k}>{k}</code>
                ))}
                .
              </span>
            </header>
            {rows.length === 0 ? (
              <div class="deck-properties-empty">No custom variables yet.</div>
            ) : (
              <ul class="deck-properties-rows">
                {rows.map((row, i) => (
                  <li class="deck-properties-row" key={row.id}>
                    <input
                      class="deck-properties-input deck-properties-key"
                      placeholder="key"
                      value={row.key}
                      onInput={(e) =>
                        setRow(i, { key: (e.currentTarget as HTMLInputElement).value })
                      }
                    />
                    <input
                      class="deck-properties-input deck-properties-value"
                      placeholder="value"
                      value={row.value}
                      onInput={(e) =>
                        setRow(i, { value: (e.currentTarget as HTMLInputElement).value })
                      }
                    />
                    <button
                      type="button"
                      class="deck-properties-remove"
                      onClick={() => deleteRow(i)}
                      title="Remove variable"
                      aria-label={`Remove variable ${row.key || i + 1}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" class="toolbar-btn deck-properties-add" onClick={addRow}>
              + Variable
            </button>
          </section>

          {convertible > 0 && (
            <section class="deck-properties-section">
              <span class="deck-properties-label">Slots</span>
              <span class="deck-properties-hint">
                {convertible} slide{convertible === 1 ? ' places its' : 's place their'} blocks by
                position. Named slots make it explicit where each block goes. Slides look the same.
              </span>
              <button
                type="button"
                class="toolbar-btn deck-properties-add"
                onClick={() => {
                  onClose()
                  void convertDeck()
                }}
              >
                Convert all to slots
              </button>
            </section>
          )}
        </div>

        {error && <div class="deck-properties-error">{error}</div>}

        <footer class="deck-properties-footer">
          <button type="button" class="export-dialog-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            class="toolbar-btn deck-properties-save"
            onClick={() => void save()}
          >
            Save
          </button>
        </footer>
      </div>
    </div>
  )
}
