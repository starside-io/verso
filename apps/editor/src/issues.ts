import {
  type BlockPath,
  type DeckIssue,
  parseBlockPath,
  validateDeck,
} from '@starside-io/verso-runtime'
import { type Manifest, type Slide, slideIdsOf } from '@starside-io/verso-schema'
import { registry } from './slots'

// Deck validation as the editor shows it.

// The editor cannot load verso.config.ts, so a layout or block it does not know
// may still be fine. Report those as warnings that say so.
const CUSTOMIZABLE: Record<string, string> = {
  'unknown-layout': 'Ignore this if verso.config.ts defines the layout.',
  'unknown-block-type': 'Ignore this if verso.config.ts defines the block.',
}

const FIX_FILE = 'The editor picks up the change as soon as the file is saved.'

export interface EditorIssuesInput {
  manifest: Manifest
  slides: Map<string, Slide>
  /** Slide files that could not be read, by slide id. */
  loadErrors: ReadonlyMap<string, DeckIssue[]>
  /** What is wrong with deck.json or the theme files on disk. */
  deckErrors?: readonly string[]
}

export const collectIssues = ({
  manifest,
  slides,
  loadErrors,
  deckErrors = [],
}: EditorIssuesInput): DeckIssue[] => {
  const deck = deckErrors.map(
    (message): DeckIssue => ({
      severity: 'error',
      code: 'json-invalid',
      message,
      hint: `Until it is fixed you see the last version that could be read. ${FIX_FILE}`,
    }),
  )
  const unreadable = [...loadErrors.values()].flat().map(
    (issue): DeckIssue => ({
      ...issue,
      hint: [issue.hint, FIX_FILE].filter(Boolean).join(' '),
    }),
  )
  const found = validateDeck({ manifest, slides, registry })
    .filter((i) => !(i.code === 'missing-slide' && i.slideId && loadErrors.has(i.slideId)))
    .map((issue): DeckIssue => {
      const note = CUSTOMIZABLE[issue.code]
      if (!note) return issue
      return { ...issue, severity: 'warning', hint: [issue.hint, note].filter(Boolean).join(' ') }
    })
  return [...deck, ...unreadable, ...found]
}

export interface IssueGroup {
  /** Undefined for issues about the deck as a whole. */
  slideId?: string
  issues: DeckIssue[]
}

/** Issues by slide, in deck order. Errors come first within a slide. */
export const groupIssues = (issues: readonly DeckIssue[], manifest: Manifest): IssueGroup[] => {
  const bySlide = new Map<string | undefined, DeckIssue[]>()
  for (const issue of issues) {
    const list = bySlide.get(issue.slideId)
    if (list) list.push(issue)
    else bySlide.set(issue.slideId, [issue])
  }
  const order = [undefined, ...slideIdsOf(manifest.slide_order)]
  const ids = [...new Set([...order, ...bySlide.keys()])].filter((id) => bySlide.has(id))
  return ids.map((slideId) => ({
    slideId,
    issues: [...bySlide.get(slideId)!].sort(
      (a, b) => Number(b.severity === 'error') - Number(a.severity === 'error'),
    ),
  }))
}

export type IssueTarget =
  | { kind: 'block'; path: BlockPath }
  | { kind: 'slot'; name: string }
  | { kind: 'content' }
  | { kind: 'layout' }
  | { kind: 'slide' }

const BLOCK_ADDRESS = /^(.+:)?\d+(\.\d+)*$/

/** What part of the slide an issue's `path` points at. */
export const issueTarget = ({ path }: Pick<DeckIssue, 'path'>): IssueTarget => {
  if (!path) return { kind: 'slide' }
  if (path.startsWith('slots.')) return { kind: 'slot', name: path.slice('slots.'.length) }
  if (path === 'content' || path === 'layout') return { kind: path }
  if (BLOCK_ADDRESS.test(path)) return { kind: 'block', path: parseBlockPath(path) }
  return { kind: 'slide' }
}

/**
 * Validator messages name the slide and layout, which the editor already shows
 * next to them. `Slide "x" (layout "y") has ...` becomes `Has ...`.
 */
export const shortMessage = (issue: DeckIssue): string => {
  const text = issue.message.replace(
    /^Slide "[^"]*"(?: \(layout "[^"]*"\))? (?=has|fills|uses|lists|is)/,
    '',
  )
  return text === issue.message ? text : text.charAt(0).toUpperCase() + text.slice(1)
}
