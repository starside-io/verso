import type { LayoutCatalogEntry } from '@starside-io/verso-layouts'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { searchLayouts } from '../layouts'
import { isValidSlideId, slugify, uniqueId } from '../scaffold'
import { activeSlide, addSlide, changeLayout, layoutPicker, takenSlideIds } from '../state'
import { LayoutThumb } from './LayoutThumb'

const slotSummary = (layout: LayoutCatalogEntry): string =>
  layout.slots.length > 0 ? `Slots: ${layout.slots.map((s) => s.name).join(', ')}` : 'Title only'

/** Layout chooser. Also the new slide dialog, which needs a layout first. */
export const LayoutPicker = ({ mode }: { mode: 'switch' | 'new' }) => {
  const current = activeSlide.value?.layout
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState(mode === 'new' ? 'content' : (current ?? ''))
  const [title, setTitle] = useState('')
  // Follows the title until the user edits it.
  const [customId, setCustomId] = useState<string | null>(null)
  const firstRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const groups = useMemo(() => searchLayouts(query), [query])
  const visible = groups.flatMap((g) => g.layouts)

  useEffect(() => {
    firstRef.current?.focus()
    listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'center' })
  }, [])

  const close = () => {
    layoutPicker.value = null
  }

  const taken = takenSlideIds()
  const id = customId ?? uniqueId(slugify(title, 'new-slide'), taken)
  const idProblem = !isValidSlideId(id)
    ? 'Use letters, digits, hyphens and underscores.'
    : taken.has(id)
      ? 'This id is already used.'
      : null

  const confirm = (name: string) => {
    if (mode === 'switch') changeLayout(name)
    else if (idProblem) return
    else void addSlide(id, title.trim() || 'New slide', name)
    close()
  }

  return (
    <div
      class="layout-picker-backdrop"
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && close()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close()
      }}
    >
      <div
        class="layout-picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby="layout-picker-title"
      >
        <header class="layout-picker-header">
          <h2 id="layout-picker-title">{mode === 'new' ? 'New slide' : 'Change layout'}</h2>
          <input
            ref={mode === 'switch' ? firstRef : undefined}
            class="form-input layout-picker-search"
            type="search"
            aria-label="Search layouts"
            placeholder="Search layouts"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !query || !visible[0]) return
              e.preventDefault()
              if (mode === 'switch') confirm(visible[0].name)
              else setPicked(visible[0].name)
            }}
          />
          <button type="button" class="pane-action" aria-label="Close" onClick={close}>
            ×
          </button>
        </header>

        {mode === 'new' && (
          <div class="layout-picker-fields">
            <label class="form-row">
              <span class="form-label">Title</span>
              <input
                ref={firstRef}
                class="form-input"
                type="text"
                value={title}
                placeholder="New slide"
                onInput={(e) => setTitle(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirm(picked)
                }}
              />
            </label>
            <label class="form-row">
              <span class="form-label">Id (file name)</span>
              <input
                class="form-input"
                type="text"
                value={id}
                onInput={(e) => setCustomId(e.currentTarget.value.trim() || null)}
              />
            </label>
          </div>
        )}

        <div class="layout-picker-list" ref={listRef}>
          {groups.length === 0 && <p class="issues-empty">No layout matches "{query}".</p>}
          {groups.map(({ category, layouts }) => (
            <section key={category}>
              <h3 class="layout-picker-category">{category}</h3>
              <div class="layout-picker-grid">
                {layouts.map((layout) => (
                  <button
                    type="button"
                    key={layout.name}
                    data-layout={layout.name}
                    class={`layout-card${picked === layout.name ? ' is-active' : ''}`}
                    aria-pressed={picked === layout.name}
                    title={[
                      layout.description,
                      layout.avoidWhen && `Avoid when: ${layout.avoidWhen}`,
                      slotSummary(layout),
                    ]
                      .filter(Boolean)
                      .join('\n\n')}
                    onClick={() =>
                      mode === 'switch' ? confirm(layout.name) : setPicked(layout.name)
                    }
                    onDblClick={() => mode === 'new' && confirm(layout.name)}
                  >
                    <LayoutThumb layout={layout} />
                    <span class="layout-card-label">{layout.label}</span>
                    <span class="layout-card-use">{layout.whenToUse}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        {mode === 'new' && (
          <footer class="layout-picker-footer">
            {idProblem && <span class="form-error">{idProblem}</span>}
            <button type="button" class="export-dialog-cancel" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              class="toolbar-btn deck-properties-save"
              disabled={idProblem !== null}
              onClick={() => confirm(picked)}
            >
              Create slide
            </button>
          </footer>
        )}
      </div>
    </div>
  )
}
