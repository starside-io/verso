import { type DeckIssue, type LayoutSlotDef, formatBlockPath } from '@starside-io/verso-runtime'
import type { ContentBlock, Slide } from '@starside-io/verso-schema'
import { useEffect, useRef } from 'preact/hooks'
import { type FlatBlock, flattenBlocks } from '../blockTree'
import { BLOCK_CATEGORIES, BLOCK_MENU, blockStub } from '../blocks'
import { issueTarget } from '../issues'
import { addBlockToSlot, convertToSlots, slotCountHint, slotDefsOf } from '../slots'
import {
  activeBlockPath,
  applySlide,
  convertSlide,
  focusedSlot,
  hoveredBlockPath,
  layoutPicker,
} from '../state'
import { Icon } from './Icon'
import { IssueNote } from './IssueNote'

const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`

const blockSummary = (block: ContentBlock): string => {
  // The custom-block fallback types every field as unknown.
  const b = block as Record<string, any> & { type: string }
  switch (b.type) {
    case 'heading':
    case 'text':
    case 'badge':
    case 'callout':
    case 'quote':
      return (b.text ?? '').slice(0, 60)
    case 'bullets':
      return count(b.items?.length ?? 0, 'item')
    case 'image':
      return b.alt || (String(b.src ?? '').startsWith('data:') ? 'inline image' : (b.src ?? ''))
    case 'code':
      return b.language ?? 'code'
    case 'card':
    case 'panel':
      return b.header ?? count(b.content?.length ?? 0, 'block')
    case 'icon':
      return b.name ?? ''
    case 'chart':
      return b.title ?? b.kind ?? ''
    case 'table':
      return b.caption ?? `${count(b.rows?.length ?? 0, 'row')}, ${b.columns?.length ?? 0} columns`
    case 'matrix':
      return count(b.items?.length ?? 0, 'item')
    case 'gantt':
      return count(b.workstreams?.length ?? 0, 'workstream')
    case 'driver-tree':
      return b.root?.label ?? ''
    case 'svg':
      return b.alt ?? ''
    case 'embed':
      return b.title ?? b.src ?? ''
    default:
      return ''
  }
}

const BlockRow = ({ entry, issues }: { entry: FlatBlock; issues: DeckIssue[] }) => {
  const { block, path, depth } = entry
  const key = formatBlockPath(path)
  const selected = activeBlockPath.value
  const isActive = selected !== null && formatBlockPath(selected) === key
  const own = issues.filter((i) => i.path === key)
  const severity = own.some((i) => i.severity === 'error') ? 'error' : 'warning'
  const select = () => {
    activeBlockPath.value = path
    focusedSlot.value = null
  }
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: block tree items are keyboard-navigable
    <li
      class={`block-tree-item${isActive ? ' is-active' : ''}`}
      style={{ paddingLeft: `${0.5 + depth * 0.85}rem` }}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: block tree items are keyboard-navigable
      tabIndex={0}
      onClick={select}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        select()
      }}
      onMouseEnter={() => {
        hoveredBlockPath.value = path
      }}
      onMouseLeave={() => {
        hoveredBlockPath.value = null
      }}
    >
      <span class="block-tree-type">{block.type}</span>
      <span class="block-tree-summary">{blockSummary(block)}</span>
      {own.length > 0 && (
        <span class={`issue-mark is-${severity}`} title={own.map((i) => i.message).join('\n')}>
          <Icon name="alert" size={13} aria-label={severity} />
        </span>
      )}
    </li>
  )
}

/** Native select, so the list is never clipped by the scrolling pane. */
const AddBlock = ({ slide, slot }: { slide: Slide; slot: LayoutSlotDef }) => (
  <select
    class="slot-add"
    aria-label={`Add a block to ${slot.name}`}
    title={`Add a block to "${slot.name}"`}
    value=""
    onChange={(e) => {
      const type = e.currentTarget.value
      e.currentTarget.value = ''
      const block = blockStub(type)
      if (!block) return
      const added = addBlockToSlot(slide, slot.name, block)
      activeBlockPath.value = added.path
      focusedSlot.value = null
      applySlide(added.slide)
    }}
  >
    <option value="" disabled hidden>
      + Add
    </option>
    {BLOCK_CATEGORIES.map((category) => {
      const entries = BLOCK_MENU.filter(
        (b) => b.category === category && (!slot.accepts || slot.accepts.includes(b.type)),
      )
      return entries.length > 0 ? (
        <optgroup label={category} key={category}>
          {entries.map((b) => (
            <option value={b.type} key={b.type}>
              {b.label}
            </option>
          ))}
        </optgroup>
      ) : null
    })}
  </select>
)

interface GroupProps {
  slide: Slide
  name: string
  def?: LayoutSlotDef
  blocks: FlatBlock[]
  issues: DeckIssue[]
}

const SlotGroup = ({ slide, name, def, blocks, issues }: GroupProps) => {
  const ref = useRef<HTMLElement>(null)
  const isFocused = focusedSlot.value === name
  useEffect(() => {
    if (isFocused) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [isFocused])
  const own = issues.filter((issue) => {
    const target = issueTarget(issue)
    return target.kind === 'slot' ? target.name === name : name === target.kind
  })
  const filled = slide.slots?.[name]?.length ?? 0
  const hint = def ? slotCountHint(def) : ''
  const isHidden = name === 'content'
  return (
    <section ref={ref} class={`slot-group${isFocused ? ' is-focused' : ''}`} data-slot={name}>
      <header class="slot-head">
        <span class="slot-name" title={def?.description}>
          {isHidden ? 'Not shown' : name}
        </span>
        <span class="slot-count">{hint}</span>
        {def && (def.max === undefined || filled < def.max) && (
          <AddBlock slide={slide} slot={def} />
        )}
      </header>
      {own.map((issue) => (
        <IssueNote issue={issue} key={issue.code} />
      ))}
      {blocks.length > 0 ? (
        <ul class="block-tree">
          {blocks.map((entry) => (
            <BlockRow entry={entry} issues={issues} key={formatBlockPath(entry.path)} />
          ))}
        </ul>
      ) : (
        own.length === 0 && <p class="slot-empty">{def?.description ?? 'Empty'}</p>
      )}
    </section>
  )
}

export const BlockTree = ({ slide, issues }: { slide: Slide; issues: DeckIssue[] }) => {
  const all = flattenBlocks(slide)
  const inSlot = (name: string) => all.filter((e) => e.path[0] === name)
  const inContent = all.filter((e) => typeof e.path[0] === 'number')
  const defs = slotDefsOf(slide)

  // Positional content that the layout maps to slots on its own.
  if (!slide.slots && slide.content.length > 0) {
    const notes = issues.filter((i) => i.path === 'content')
    return (
      <>
        {notes.map((issue) => (
          <IssueNote issue={issue} key={issue.code} />
        ))}
        <ul class="block-tree">
          {inContent.map((entry) => (
            <BlockRow entry={entry} issues={issues} key={formatBlockPath(entry.path)} />
          ))}
        </ul>
        {convertToSlots(slide) && (
          <p class="slot-convert">
            Blocks are placed by position.{' '}
            <button type="button" class="link-btn" onClick={convertSlide}>
              Convert to slots
            </button>
          </p>
        )}
      </>
    )
  }

  const undeclared = Object.keys(slide.slots ?? {}).filter((n) => !defs.some((d) => d.name === n))
  return (
    <>
      {defs.map((def) => (
        <SlotGroup
          key={def.name}
          slide={slide}
          name={def.name}
          def={def}
          blocks={inSlot(def.name)}
          issues={issues}
        />
      ))}
      {undeclared.map((name) => (
        <SlotGroup key={name} slide={slide} name={name} blocks={inSlot(name)} issues={issues} />
      ))}
      {inContent.length > 0 && (
        <SlotGroup slide={slide} name="content" blocks={inContent} issues={issues} />
      )}
      {defs.length === 0 && undeclared.length === 0 && inContent.length === 0 && (
        <p class="slot-empty">
          This layout shows no blocks.{' '}
          <button
            type="button"
            class="link-btn"
            onClick={() => {
              layoutPicker.value = 'switch'
            }}
          >
            Pick another layout
          </button>
        </p>
      )}
    </>
  )
}
