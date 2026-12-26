import { type BlockPath, formatBlockPath, splitBlockPath } from '@starside-io/verso-runtime'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { getBlockAt, moveBlockAt, removeBlockAt, replaceBlockAt } from '../blockTree'
import { SLIDE_FIELDS, SLIDE_MORE_FIELDS } from '../fields'
import { issueTarget } from '../issues'
import { layoutLabel, moveBlockToSlot, slotsFor } from '../slots'
import {
  activeBlockPath,
  activeSlide,
  activeSlideId,
  applySlide,
  issues,
  layoutPicker,
} from '../state'
import { BlockForm } from './BlockForms'
import { BlockTree } from './BlockTree'
import { Fields } from './Fields'
import { IssueNote } from './IssueNote'

const Collapsible = ({
  label,
  startOpen,
  children,
}: {
  label: string
  startOpen: boolean
  children: ComponentChildren
}) => {
  const [open, setOpen] = useState(startOpen)
  return (
    <div class="inspector-section inspector-section-collapsible">
      <button
        type="button"
        class="inspector-section-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span class="inspector-section-label">{label}</span>
        <span class="inspector-section-caret">{open ? '▾' : '▸'}</span>
      </button>
      {open && children}
    </div>
  )
}

/** Same address with the last index moved by `delta`. */
const siblingPath = (path: BlockPath, delta: number): BlockPath =>
  [...path.slice(0, -1), (path[path.length - 1] as number) + delta] as BlockPath

const SelectedBlock = ({
  slide,
  path,
  block,
}: {
  slide: Slide
  path: BlockPath
  block: ContentBlock
}) => {
  const [refused, setRefused] = useState<string | null>(null)
  const address = formatBlockPath(path)
  const own = issues.value.filter((i) => i.slideId === slide.id && i.path === address)
  const slot = splitBlockPath(path).slot
  const otherSlots = slide.slots ? slotsFor(slide, block).filter((name) => name !== slot) : []

  const move = (delta: -1 | 1) => {
    const target = siblingPath(path, delta)
    if (!getBlockAt(slide, target)) return
    if (applySlide(moveBlockAt(slide, path, delta)) === null) activeBlockPath.value = target
  }

  const moveTo = (name: string) => {
    const moved = moveBlockToSlot(slide, path, name)
    if (moved && applySlide(moved.slide) === null) activeBlockPath.value = moved.path
  }

  const remove = () => {
    if (!window.confirm('Delete this block?')) return
    activeBlockPath.value = null
    applySlide(removeBlockAt(slide, path))
  }

  return (
    <div class="inspector-section inspector-form">
      <div class="inspector-section-label">
        <span>Edit {block.type}</span>
        <span class="inspector-form-actions">
          <button
            type="button"
            class="form-icon-btn"
            title="Move up"
            disabled={!getBlockAt(slide, siblingPath(path, -1))}
            onClick={() => move(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            class="form-icon-btn"
            title="Move down"
            disabled={!getBlockAt(slide, siblingPath(path, 1))}
            onClick={() => move(1)}
          >
            ↓
          </button>
          <button type="button" class="form-icon-btn" title="Delete" onClick={remove}>
            ×
          </button>
        </span>
      </div>
      {own.map((issue) => (
        <IssueNote issue={issue} key={issue.code} />
      ))}
      {otherSlots.length > 0 && (
        <label class="form-row form-row-inline">
          <span class="form-label">{slot === undefined ? 'Show in' : 'Slot'}</span>
          <select
            class="form-input"
            data-role="move-to-slot"
            value={slot ?? ''}
            onChange={(e) => moveTo(e.currentTarget.value)}
          >
            <option value={slot ?? ''}>{slot ?? 'Not shown'}</option>
            {otherSlots.map((name) => (
              <option value={name} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <BlockForm
        block={block}
        onChange={(next) => setRefused(applySlide(replaceBlockAt(slide, path, next)))}
      />
      {refused && <p class="form-error">Not applied. {refused}</p>}
    </div>
  )
}

export const Inspector = () => {
  const slide = activeSlide.value
  const path = activeBlockPath.value

  if (!slide) {
    const unreadable = issues.value.filter((i) => i.slideId === activeSlideId.value)
    if (unreadable.length > 0) {
      return (
        <div class="inspector">
          <div class="inspector-section">
            <div class="inspector-section-label">Slide</div>
            {unreadable.map((issue, i) => (
              <IssueNote issue={issue} key={`${issue.code}-${i}`} />
            ))}
          </div>
        </div>
      )
    }
    return (
      <div class="inspector">
        <p class="form-hint" style={{ padding: '1rem' }}>
          Select a slide to inspect its blocks.
        </p>
      </div>
    )
  }

  const slideIssues = issues.value.filter((i) => i.slideId === slide.id)
  const general = slideIssues.filter((i) => ['slide', 'layout'].includes(issueTarget(i).kind))
  const selected = path ? getBlockAt(slide, path) : null

  return (
    <div class="inspector">
      <div class="inspector-section">
        <div class="inspector-section-label">Slide</div>
        {general.map((issue, i) => (
          <IssueNote issue={issue} key={`${issue.code}-${i}`} />
        ))}
        <Fields defs={SLIDE_FIELDS} target={slide} onChange={applySlide} />
      </div>

      <div class="inspector-section">
        <div class="inspector-section-label">
          <span>Blocks</span>
          <button
            type="button"
            class="link-btn inspector-layout-link"
            title="Change layout"
            onClick={() => {
              layoutPicker.value = 'switch'
            }}
          >
            {layoutLabel(slide.layout)}
          </button>
        </div>
        <BlockTree slide={slide} issues={slideIssues} />
      </div>

      {selected && path && (
        // Keyed so drafts and messages never carry over to another block.
        <SelectedBlock
          key={`${slide.id}/${formatBlockPath(path)}/${selected.type}`}
          slide={slide}
          path={path}
          block={selected}
        />
      )}

      <Collapsible label="Speaker notes" startOpen>
        <textarea
          class="form-input form-textarea"
          value={slide.notes ?? ''}
          placeholder="Notes shown in speaker mode (?mode=speaker)"
          rows={4}
          onInput={(e) => applySlide({ ...slide, notes: e.currentTarget.value || undefined })}
        />
      </Collapsible>

      <Collapsible label="Annotation" startOpen>
        <textarea
          class="form-input form-textarea"
          value={slide.annotation ?? ''}
          placeholder="Free-form note for editors. Not rendered in the deck."
          rows={4}
          onInput={(e) => applySlide({ ...slide, annotation: e.currentTarget.value || undefined })}
        />
      </Collapsible>

      <Collapsible label="More" startOpen={false}>
        <Fields defs={SLIDE_MORE_FIELDS} target={slide} onChange={applySlide} key={slide.id} />
      </Collapsible>
    </div>
  )
}
