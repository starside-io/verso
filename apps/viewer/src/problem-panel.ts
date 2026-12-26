import {
  type DeckIssue,
  type LayoutDef,
  type RawHtml,
  type ResolvedRegistry,
  defineLayout,
  html,
  isBlockingIssue,
  parseSlideFiles,
  validateDeck,
} from '@starside-io/verso-runtime'
import { type Manifest, Slide } from '@starside-io/verso-schema'

const PROBLEM_LAYOUT = 'verso-problem'

type Problem = Pick<DeckIssue, 'message' | 'hint'>

const panel = (slideId: string, problems: readonly Problem[]): RawHtml => html`
  <div class="verso-problem">
    <h1>Slide "${slideId}" cannot be shown</h1>
    <ul>
      ${problems.map(
        ({ message, hint }) => html`<li>
          <p>${message}</p>
          ${hint ? html`<p class="verso-problem-hint">${hint}</p>` : ''}
        </li>`,
      )}
    </ul>
    <p class="verso-problem-hint">Fix slides/${slideId}.json. The page reloads when the file is saved.</p>
  </div>`

// A block with a missing field can pass the schema as a custom block and only
// fail once it is drawn.
const guarded = (layout: LayoutDef): LayoutDef => ({
  ...layout,
  render: (slide, ctx) => {
    try {
      return layout.render(slide, ctx)
    } catch (err) {
      console.error(err)
      return panel(slide.id, [
        {
          message: `Drawing the slide failed: ${(err as Error).message}`,
          hint: 'Run "verso validate" to see which field is missing or has the wrong type.',
        },
      ])
    }
  },
})

/** Keeps the slide in its audience paths and its name in the agenda. */
const standIn = (id: string, raw: unknown): Slide => {
  const { title, notes, path_include, path_exclude } = (raw ?? {}) as Record<string, unknown>
  const base = { id, layout: PROBLEM_LAYOUT }
  const parsed = Slide.safeParse({ ...base, title, notes, path_include, path_exclude })
  return parsed.success ? parsed.data : Slide.parse(base)
}

export interface DrawableDeck {
  slides: Map<string, Slide>
  registry: ResolvedRegistry
  /** Everything wrong with the deck, including what the panels show. */
  issues: DeckIssue[]
}

/**
 * Swap every slide that cannot be drawn for one that lists its errors, so a
 * single broken file does not take the whole preview down.
 */
export const isolateBrokenSlides = (
  manifest: Manifest,
  files: Record<string, unknown>,
  registry: ResolvedRegistry,
): DrawableDeck => {
  const { slides, unreadable } = parseSlideFiles(files)
  const issues = [
    ...[...unreadable.values()].flat(),
    ...validateDeck({ manifest, slides, registry }).filter(
      (i) => !(i.code === 'missing-slide' && i.slideId && unreadable.has(i.slideId)),
    ),
  ]
  const problems = new Map<string, DeckIssue[]>()
  for (const issue of issues.filter(isBlockingIssue)) {
    if (!issue.slideId) continue
    problems.set(issue.slideId, [...(problems.get(issue.slideId) ?? []), issue])
  }
  for (const id of problems.keys()) slides.set(id, standIn(id, slides.get(id) ?? files[id]))

  const problemLayout = defineLayout({
    name: PROBLEM_LAYOUT,
    render: ({ id }) => panel(id, problems.get(id) ?? []),
  })
  const layouts = new Map([...registry.layouts].map(([name, l]) => [name, guarded(l)]))
  layouts.set(PROBLEM_LAYOUT, problemLayout)
  return { slides, registry: { ...registry, layouts }, issues }
}
