import { batch, computed, signal } from '@preact/signals'
import {
  type BlockPath,
  type DeckIssue,
  describeZodError,
  isBlockingIssue,
} from '@starside-io/verso-runtime'
import {
  Manifest,
  type SectionMarker,
  Slide,
  type SlideOrderEntry,
  type Theme,
  isSectionMarker,
  slideIdsOf,
  z,
} from '@starside-io/verso-schema'
import { builtInThemes } from '@starside-io/verso-themes'
import {
  deleteSlide as apiDeleteSlide,
  reorderSlides as apiReorderSlides,
  saveTheme as apiSaveTheme,
  fetchManifest,
  fetchSlides,
  fetchThemes,
  onDeckChange,
  readUndisturbed,
  saveManifest,
  saveSlide,
} from './api'
import { collectIssues, issueTarget } from './issues'
import { mergeOverflows } from './overflow'
import { scaffoldSlide, slugify, uniqueId } from './scaffold'
import { convertToSlots, layoutLabel, slideProblem, switchLayout } from './slots'

export const manifest = signal<Manifest | null>(null)
export const slides = signal<Map<string, Slide>>(new Map())
export const projectThemes = signal<Theme[]>([])
export const activeSlideId = signal<string | null>(null)
export const activePathId = signal<string>('full')
// When set, the editor and paths view dim slides not in this path. UI-only,
// not persisted - it's a viewing aid for reviewing one audience's flow.
export const filterPathId = signal<string | null>(null)
// Cmd+K slide search palette open state. Signal-based so any component can
// trigger it (e.g. a button in the SlideList header).
export const slideSearchOpen = signal<boolean>(false)
// Cmd+Shift+F deck-wide find & replace modal.
export const findReplaceOpen = signal<boolean>(false)
// Top-toolbar "Deck properties" modal: title + variables editor.
export const deckPropertiesOpen = signal<boolean>(false)
// Top-toolbar "Watermark" modal: text + position + opacity.
export const watermarkOpen = signal<boolean>(false)
// Inspector "Browse icons" picker. Triggered from the IconBlock form. The
// caller stores a callback that receives the chosen { name, weight } so a
// single picker instance serves any block that wants to pick an icon.
export const iconPickerOpen = signal<boolean>(false)
export const iconPickerSeed = signal<{ name?: string; weight?: string } | null>(null)
export const iconPickerCallback = signal<((next: { name: string; weight: string }) => void) | null>(
  null,
)
// Layout picker, mounted at the App root. 'switch' changes the active slide's
// layout; 'new' asks for a title and creates a slide after the active one.
export const layoutPicker = signal<'switch' | 'new' | null>(null)
export const loadError = signal<string | null>(null)
export const loaded = signal(false)

// All themes the editor can show: built-ins shipped with @starside-io/verso-themes plus
// any project-local theme JSON files. Project themes win on name collision.
export const themes = computed<{ theme: Theme; source: 'builtin' | 'project' }[]>(() => {
  const seen = new Set<string>()
  const out: { theme: Theme; source: 'builtin' | 'project' }[] = []
  for (const t of projectThemes.value) {
    seen.add(t.name)
    out.push({ theme: t, source: 'project' })
  }
  for (const t of builtInThemes) {
    if (!seen.has(t.name)) out.push({ theme: t, source: 'builtin' })
  }
  return out
})

export const orderedSlides = computed(() => {
  const m = manifest.value
  if (!m) return []
  const map = slides.value
  return slideIdsOf(m.slide_order)
    .map((id) => map.get(id))
    .filter((s): s is Slide => !!s)
})

// Slide list grouping: walk slide_order, splitting into runs separated by
// section markers. The first run (before any section) lives under a `null`
// section. Used by SlideList to render section headers between groups.
export interface SlideGroup {
  section: SectionMarker | null
  slides: Slide[]
}
export const slideGroups = computed<SlideGroup[]>(() => {
  const m = manifest.value
  if (!m) return []
  const map = slides.value
  const groups: SlideGroup[] = [{ section: null, slides: [] }]
  for (const entry of m.slide_order) {
    if (isSectionMarker(entry)) {
      groups.push({ section: entry, slides: [] })
      continue
    }
    // A file that cannot be read is still listed, so its errors can be seen in
    // the preview and the file can be deleted.
    const slide =
      map.get(entry) ??
      (loadErrors.value.has(entry) ? Slide.parse({ id: entry, layout: 'cannot be read' }) : null)
    if (slide) groups[groups.length - 1]!.slides.push(slide)
  }
  // Drop the implicit leading group if it has no slides AND there are
  // explicit sections - cleaner UI for decks that start with a section.
  if (groups.length > 1 && groups[0]!.slides.length === 0 && groups[0]!.section === null) {
    groups.shift()
  }
  return groups
})

// Slide files that could not be read on load, with what is wrong with each.
export const loadErrors = signal<Map<string, DeckIssue[]>>(new Map())

// Why deck.json or a theme could not be read again after a change on disk.
export const deckErrors = signal<string[]>([])

// Live validation of the deck in memory, including edits not saved yet.
export const issues = computed<DeckIssue[]>(() =>
  manifest.value
    ? collectIssues({
        manifest: manifest.value,
        slides: slides.value,
        loadErrors: loadErrors.value,
        deckErrors: deckErrors.value,
      })
    : [],
)

// Slides whose latest edit has an error that blocks saving. They live in memory
// only until a later edit fixes them.
export const unsavedSlides = signal<ReadonlySet<string>>(new Set())
const markUnsaved = (id: string, unsaved: boolean): void => {
  if (unsavedSlides.value.has(id) === unsaved) return
  const next = new Set(unsavedSlides.value)
  if (unsaved) next.add(id)
  else next.delete(id)
  unsavedSlides.value = next
}

export const activeSlide = computed(() => {
  const id = activeSlideId.value
  if (!id) return null
  return slides.value.get(id) ?? null
})

export const activeThemeName = computed(() => manifest.value?.theme ?? null)

// Paths view: when true, the timeline draws lines and dots using the active
// theme's role colors (primary/secondary/accent/...) instead of each path's
// own custom color. Lets the user preview how things look against the brand
// palette without permanently rewriting path colors.
export const useThemeColorsForPaths = signal(false)

// Resolved theme palette as a positional array. Used by PathsView when the
// toggle above is on. Roles fall back gracefully (accent → secondary, surface
// → classic, muted → secondary) so the array is always populated.
export const themeColorPalette = computed<string[]>(() => {
  const m = manifest.value
  if (!m) return []
  const ref = m.theme
  let theme: Theme | undefined
  if (typeof ref === 'string') {
    theme = themes.value.find((t) => t.theme.name === ref)?.theme
  } else {
    theme = ref
  }
  if (!theme) return []
  const c = theme.colors
  return [
    c.primary,
    c.secondary,
    c.accent ?? c.secondary,
    c.classic,
    c.surface ?? c.classic,
    c.muted ?? c.secondary,
  ]
})

export const status = signal<{ kind: 'idle' | 'saving' | 'ok' | 'error'; message?: string }>({
  kind: 'idle',
})

// Right-pane tab state.
export const rightTab = signal<'inspector' | 'transitions' | 'themes'>('inspector')

// Panel under the preview.
export const bottomTab = signal<'json' | 'issues'>('json')

// Top-level view mode: normal editor or paths overview.
export const viewMode = signal<'editor' | 'paths'>('editor')

// Editor chrome theme. Persisted to localStorage so the choice survives
// reloads. Dark is the default - the light variant is brand-tinted, not
// pure white. The attribute on <html> is the source of truth for CSS;
// applying it imperatively avoids relying on render-time signal subscriptions.
export type EditorThemeMode = 'dark' | 'light'
const THEME_KEY = 'verso.editor.theme'
const readStoredTheme = (): EditorThemeMode => {
  if (typeof localStorage === 'undefined') return 'dark'
  const v = localStorage.getItem(THEME_KEY)
  return v === 'light' ? 'light' : 'dark'
}
const applyThemeAttr = (mode: EditorThemeMode): void => {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode)
  }
}
export const editorTheme = signal<EditorThemeMode>(readStoredTheme())
applyThemeAttr(editorTheme.peek())
export const setEditorTheme = (next: EditorThemeMode): void => {
  editorTheme.value = next
  applyThemeAttr(next)
  if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, next)
}
export const toggleEditorTheme = (): void =>
  setEditorTheme(editorTheme.value === 'dark' ? 'light' : 'dark')

// True while a PDF build is in flight - the toolbar disables the button so the
// user can't kick off a parallel build.
export const pdfBuilding = signal(false)

// HTML export confirm dialog. Toolbar sets this to true; the App renders the
// dialog at the root so it isn't trapped inside the toolbar's containing
// block (the toolbar uses backdrop-filter, which scopes position: fixed).
export const htmlExportOpen = signal(false)
export const htmlExportRunner = signal<((inlineImages: boolean) => void) | null>(null)

// Slide overflow detection. The viewer iframe (apps/viewer) measures the
// rendered slide and postMessages a `verso:overflow` payload back here whenever
// the active slide would be clipped in PDF/HTML/PNG export. We keep the running map keyed by
// slide id; the latest report from the viewer wins. Empty array clears the
// active slide's entry (we only ever know about the visible slide).
export const slideOverflows = signal<Map<string, number>>(new Map())

// Editing target. Address of a block in `slide.content` ([2, 0] = first child
// of the third top-level block) or in a slot (['left', 0]).
export const activeBlockPath = signal<BlockPath | null>(null)
// Transient hover highlight, separate from the persistent selection.
export const hoveredBlockPath = signal<BlockPath | null>(null)
// Slot (or 'content') the last clicked issue pointed at. The block tree marks it.
export const focusedSlot = signal<string | null>(null)

export const selectSlide = (id: string, path: BlockPath | null = null): void => {
  activeSlideId.value = id
  activeBlockPath.value = path
  focusedSlot.value = null
  editNotice.value = null
}

/** Show the slide an issue is about and select the block or slot it points at. */
export const goToIssue = (issue: DeckIssue): void => {
  const { slideId } = issue
  if (!slideId || !takenSlideIds().has(slideId)) return
  const target = issueTarget(issue)
  viewMode.value = 'editor'
  rightTab.value = 'inspector'
  selectSlide(slideId, target.kind === 'block' ? target.path : null)
  if (target.kind === 'slot') focusedSlot.value = target.name
  if (target.kind === 'content') focusedSlot.value = 'content'
}

// One line about what the last edit did beyond the obvious, shown above the
// preview until the next edit.
export const editNotice = signal<string | null>(null)

// Per-slide undo/redo. We keep snapshots of the previous Slide objects (parsed
// schema instances are effectively immutable, so reference reuse is safe). We
// only track slide-level changes - manifest/theme/slide-list ops are rare and
// deliberate, so excluding them keeps Cmd+Z behavior predictable.
const HISTORY_CAP = 50
type SlideHistory = { past: Slide[]; future: Slide[] }
const histories = new Map<string, SlideHistory>()
const historyTick = signal(0)
const getHistory = (id: string): SlideHistory => {
  let h = histories.get(id)
  if (!h) {
    h = { past: [], future: [] }
    histories.set(id, h)
  }
  return h
}
/** Make a slide the version that undo goes back to. */
const recordHistory = (slide: Slide): void => {
  const h = getHistory(slide.id)
  h.past.push(slide)
  if (h.past.length > HISTORY_CAP) h.past.shift()
  h.future.length = 0
  historyTick.value++
}
export const canUndo = computed<boolean>(() => {
  historyTick.value
  const id = activeSlideId.value
  return !!(id && (histories.get(id)?.past.length ?? 0) > 0)
})
export const canRedo = computed<boolean>(() => {
  historyTick.value
  const id = activeSlideId.value
  return !!(id && (histories.get(id)?.future.length ?? 0) > 0)
})

export const flashOk = (msg: string, ttlMs = 1500): void => {
  status.value = { kind: 'ok', message: msg }
  setTimeout(() => {
    if (status.value.kind === 'ok' && status.value.message === msg) {
      status.value = { kind: 'idle' }
    }
  }, ttlMs)
}

export const flashError = (msg: string) => {
  status.value = { kind: 'error', message: msg }
}

export const updatePath = async (
  id: string,
  patch: { label?: string; color?: string },
): Promise<void> => {
  const m = manifest.value
  if (!m || !m.paths[id]) return
  status.value = { kind: 'saving' }
  const current = m.paths[id]!
  const merged = {
    label: patch.label ?? current.label,
    ...(patch.color !== undefined
      ? { color: patch.color }
      : current.color
        ? { color: current.color }
        : {}),
  }
  const next = Manifest.parse({ ...m, paths: { ...m.paths, [id]: merged } })
  manifest.value = next
  try {
    await saveManifest(next)
    flashOk(`Updated path "${id}"`)
  } catch (err) {
    manifest.value = m
    flashError(`Failed to update path: ${(err as Error).message}`)
  }
}

export const removePath = async (id: string): Promise<void> => {
  const m = manifest.value
  if (!m || !m.paths[id]) return
  status.value = { kind: 'saving' }
  const { [id]: _removed, ...rest } = m.paths
  const next = Manifest.parse({ ...m, paths: rest })
  manifest.value = next
  try {
    await saveManifest(next)
    flashOk(`Removed path "${id}"`)
  } catch (err) {
    manifest.value = m
    flashError(`Failed to remove path: ${(err as Error).message}`)
  }
}

export const addPath = async (id: string, label: string, color?: string): Promise<void> => {
  const m = manifest.value
  if (!m) return
  if (m.paths[id]) {
    flashError(`Path "${id}" already exists`)
    return
  }
  status.value = { kind: 'saving' }
  const def = color ? { label, color } : { label }
  const next = Manifest.parse({ ...m, paths: { ...m.paths, [id]: def } })
  manifest.value = next
  try {
    await saveManifest(next)
    flashOk(`Added path "${id}"`)
  } catch (err) {
    manifest.value = m
    flashError(`Failed to add path: ${(err as Error).message}`)
  }
}

export const setActiveTheme = async (themeName: string): Promise<void> => {
  const m = manifest.value
  if (!m || m.theme === themeName) return
  status.value = { kind: 'saving' }
  const next = Manifest.parse({ ...m, theme: themeName })
  manifest.value = next // optimistic
  try {
    await saveManifest(next)
    flashOk(`Theme set to ${themeName}`)
  } catch (err) {
    manifest.value = m // rollback
    flashError(`Failed to set theme: ${(err as Error).message}`)
  }
}

export const updateActiveSlide = async (patch: (s: Slide) => Slide): Promise<void> => {
  const slide = activeSlide.value
  if (!slide) return
  await persistActiveSlide(patch(slide))
}

/** Patch the deck manifest (title, variables, etc) and persist. Optimistic. */
export const updateManifest = async (patch: (m: Manifest) => Manifest): Promise<void> => {
  const m = manifest.value
  if (!m) return
  const prev = m
  const next = Manifest.parse(patch(m))
  status.value = { kind: 'saving' }
  manifest.value = next
  try {
    await saveManifest(next)
    flashOk('Updated deck')
  } catch (err) {
    manifest.value = prev
    flashError(`Failed to update deck: ${(err as Error).message}`)
    throw err
  }
}

// Optimistic write + persist. Internal: does NOT touch undo history.
const writeSlide = async (next: Slide): Promise<void> => {
  status.value = { kind: 'saving' }
  const prev = slides.value.get(next.id)
  const map = new Map(slides.value)
  map.set(next.id, next)
  slides.value = map
  try {
    await saveSlide(next)
    onDisk.set(next.id, next)
    flashOk(`Saved ${next.id}`)
  } catch (err) {
    // Roll back, unless a newer edit has replaced this one meanwhile.
    if (prev && slides.value.get(next.id) === next) {
      const rb = new Map(slides.value)
      rb.set(prev.id, prev)
      slides.value = rb
    }
    flashError(`Save failed: ${(err as Error).message}`)
    throw err
  }
}

/**
 * Apply an edited slide and save it. An edit that leaves the slide with a
 * blocking error (say, an empty required slot) is kept in memory and listed in
 * the issues panel; the edit that fixes it saves both.
 */
const commitSlide = async (next: Slide): Promise<void> => {
  focusedSlot.value = null
  if (!slideProblem(next)) {
    await writeSlide(next)
    // A newer edit may already be waiting to be fixed.
    if (slides.value.get(next.id) === next) markUnsaved(next.id, false)
    return
  }
  slides.value = new Map(slides.value).set(next.id, next)
  markUnsaved(next.id, true)
  const count = issues.value.filter((i) => i.slideId === next.id && isBlockingIssue(i)).length
  flashError(`Not saved: ${count} error${count === 1 ? '' : 's'} on this slide`)
}

export const persistActiveSlide = async (next: Slide): Promise<void> => {
  const prev = slides.value.get(next.id)
  if (prev && prev !== next) recordHistory(prev)
  editNotice.value = null
  await commitSlide(next)
}

/**
 * Check an edited slide against the schema, then apply it. Returns the reason
 * when the schema refuses it (for example chart data that does not add up).
 */
export const applySlide = (next: Slide): string | null => {
  const parsed = Slide.safeParse(next)
  if (!parsed.success) {
    return [...new Set(parsed.error.issues.map((i) => i.message))].join(' ')
  }
  // The status area reports a failed save.
  persistActiveSlide(parsed.data).catch(() => {})
  return null
}

export const changeLayout = (layoutName: string): void => {
  const slide = activeSlide.value
  if (!slide || slide.layout === layoutName) return
  const { slide: next, notice } = switchLayout(slide, layoutName)
  activeBlockPath.value = null
  focusedSlot.value = null
  applySlide(next)
  editNotice.value = notice
}

export const convertSlide = (): void => {
  const next = activeSlide.value && convertToSlots(activeSlide.value)
  if (!next) return
  activeBlockPath.value = null
  applySlide(next)
}

/** Slides that still use positional content and can move to named slots. */
export const convertibleSlides = computed<Slide[]>(() =>
  orderedSlides.value.flatMap((slide) => convertToSlots(slide) ?? []),
)

export const convertDeck = async (): Promise<void> => {
  const converted = convertibleSlides.value
  activeBlockPath.value = null
  try {
    for (const slide of converted) await persistActiveSlide(slide)
    flashOk(
      `Converted ${converted.length} slide${converted.length === 1 ? '' : 's'} to slots`,
      4000,
    )
  } catch {
    // The status area already says which save failed.
  }
}

export const undo = async (): Promise<void> => {
  const id = activeSlideId.value
  if (!id) return
  const h = histories.get(id)
  if (!h || h.past.length === 0) return
  const current = slides.value.get(id)
  if (!current) return
  const prev = h.past.pop() as Slide
  h.future.push(current)
  historyTick.value++
  editNotice.value = null
  await commitSlide(prev)
}

export const redo = async (): Promise<void> => {
  const id = activeSlideId.value
  if (!id) return
  const h = histories.get(id)
  if (!h || h.future.length === 0) return
  const current = slides.value.get(id)
  if (!current) return
  const next = h.future.pop() as Slide
  h.past.push(current)
  historyTick.value++
  editNotice.value = null
  await commitSlide(next)
}

/** Write a new slide file, then list it in the deck right after `afterId`. */
const insertSlide = async (slide: Slide, afterId: string | null): Promise<void> => {
  const m = manifest.value
  if (!m) return
  // The file comes first: the viewer reloads when deck.json changes and must
  // find the slide by then.
  await saveSlide(slide)
  slides.value = new Map(slides.value).set(slide.id, slide)
  const order = [...m.slide_order]
  const at = afterId ? order.indexOf(afterId) : -1
  order.splice(at >= 0 ? at + 1 : order.length, 0, slide.id)
  await apiReorderSlides(order)
  manifest.value = Manifest.parse({ ...m, slide_order: order })
  selectSlide(slide.id)
}

/** Ids that cannot be given to a new slide, including files that failed to load. */
export const takenSlideIds = (): Set<string> =>
  new Set([...slides.value.keys(), ...loadErrors.value.keys()])

export const duplicateSlide = async (srcId: string): Promise<void> => {
  const src = slides.value.get(srcId)
  if (!src) return
  status.value = { kind: 'saving' }
  try {
    const id = uniqueId(`${srcId}-copy`, takenSlideIds())
    await insertSlide({ ...src, id }, srcId)
    flashOk(`Duplicated to ${id}`)
  } catch (err) {
    flashError(`Duplicate failed: ${(err as Error).message}`)
  }
}

export const addSlide = async (id: string, title: string, layout: string): Promise<void> => {
  status.value = { kind: 'saving' }
  try {
    await insertSlide(scaffoldSlide(id, title, layout), activeSlideId.value)
    flashOk(`Created ${id} (${layoutLabel(layout)})`)
  } catch (err) {
    flashError(`Add slide failed: ${(err as Error).message}`)
  }
}

// Reorders accept the full mixed shape now (slide ids + section markers) so
// dragging slides between sections, moving a section block, or any other
// rearrangement use the same path.
export const setSlideOrder = async (newOrder: SlideOrderEntry[]): Promise<void> => {
  const m = manifest.value
  if (!m) return
  status.value = { kind: 'saving' }
  const prev = m
  manifest.value = Manifest.parse({ ...m, slide_order: newOrder })
  try {
    await apiReorderSlides(newOrder)
    flashOk('Reordered')
  } catch (err) {
    manifest.value = prev
    flashError(`Reorder failed: ${(err as Error).message}`)
  }
}
export const reorderSlides = setSlideOrder

export const addSection = async (title: string, beforeIndex?: number): Promise<void> => {
  const m = manifest.value
  if (!m) return
  const taken = new Set(m.slide_order.filter(isSectionMarker).map((s) => s.id))
  const id = uniqueId(slugify(title, 'section'), taken)
  const marker: SectionMarker = { type: 'section', id, title }
  const next = [...m.slide_order]
  const at = beforeIndex == null ? next.length : Math.max(0, Math.min(next.length, beforeIndex))
  next.splice(at, 0, marker)
  await setSlideOrder(next)
}

export const renameSection = async (sectionId: string, title: string): Promise<void> => {
  const m = manifest.value
  if (!m) return
  const next = m.slide_order.map((entry) =>
    isSectionMarker(entry) && entry.id === sectionId ? { ...entry, title } : entry,
  )
  await setSlideOrder(next)
}

export const removeSection = async (sectionId: string): Promise<void> => {
  const m = manifest.value
  if (!m) return
  const next = m.slide_order.filter((entry) => !(isSectionMarker(entry) && entry.id === sectionId))
  await setSlideOrder(next)
}

export const persistTheme = async (theme: Theme): Promise<void> => {
  status.value = { kind: 'saving' }
  const prevList = projectThemes.value
  // Optimistic: replace or insert in projectThemes
  const next = prevList.filter((t) => t.name !== theme.name).concat(theme)
  projectThemes.value = next
  try {
    await apiSaveTheme(theme)
    flashOk(`Saved theme ${theme.name}`)
  } catch (err) {
    projectThemes.value = prevList
    flashError(`Theme save failed: ${(err as Error).message}`)
  }
}

export const removeSlide = async (id: string): Promise<void> => {
  status.value = { kind: 'saving' }
  try {
    await apiDeleteSlide(id)
    const map = new Map(slides.value)
    map.delete(id)
    slides.value = map
    markUnsaved(id, false)
    if (manifest.value) {
      manifest.value = Manifest.parse({
        ...manifest.value,
        slide_order: manifest.value.slide_order.filter((e) => typeof e !== 'string' || e !== id),
      })
    }
    if (activeSlideId.value === id) {
      const remaining = manifest.value ? slideIdsOf(manifest.value.slide_order) : []
      activeSlideId.value = remaining[0] ?? null
    }
    flashOk(`Deleted ${id}`)
  } catch (err) {
    flashError(`Delete failed: ${(err as Error).message}`)
  }
}

// Window listeners. Mounted once on bootstrap so the viewer iframe
// can push `verso:overflow` payloads at us. The viewer only ever knows about
// the visible slide, so an empty overflows array means "clear the current
// slide's entry"; a populated one updates that slide's overshoot.
let listenersInstalled = false
const installWindowListeners = (): void => {
  if (listenersInstalled || typeof window === 'undefined') return
  listenersInstalled = true
  window.addEventListener('message', (e: MessageEvent) => {
    const data = e.data as { type?: string; overflows?: unknown } | null
    if (data?.type !== 'verso:overflow') return
    slideOverflows.value = mergeOverflows(slideOverflows.value, data.overflows, activeSlideId.value)
  })
  window.addEventListener('beforeunload', (e) => {
    if (unsavedSlides.value.size > 0) e.preventDefault()
  })
}

const reasonOf = (file: string, err: unknown): string => {
  if (!(err instanceof z.ZodError)) return (err as Error).message
  const found = describeZodError(err).map((i) => [i.path, i.message].filter(Boolean).join(' '))
  return `${file}: ${found.join('. ')}`
}

const sameJson = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const [x, y] = [a, b] as Record<string, unknown>[]
  return Object.keys({ ...x, ...y }).every((key) => sameJson(x![key], y![key]))
}

/** Deck files as last read from or written to disk, to tell whose change is whose. */
let onDisk = new Map<string, Slide>()

/**
 * Take over the slides on disk. A slide that did not change keeps its object, so
 * nothing re-renders, and one that did can be undone like any other edit. An
 * edit that is waiting to be fixed stays, unless its file changed too.
 */
const adoptSlides = (read: Map<string, Slide>): void => {
  const current = slides.value
  const next = new Map<string, Slide>()
  for (const [id, disk] of read) {
    const mine = current.get(id)
    const isPending = unsavedSlides.value.has(id) && sameJson(onDisk.get(id), disk)
    if (mine && (isPending || sameJson(mine, disk))) {
      next.set(id, mine)
      if (!isPending) markUnsaved(id, false)
      continue
    }
    if (mine) recordHistory(mine)
    markUnsaved(id, false)
    next.set(id, disk)
  }
  for (const id of unsavedSlides.value) if (!next.has(id)) markUnsaved(id, false)
  onDisk = read
  const same = next.size === current.size && [...next].every(([id, s]) => current.get(id) === s)
  if (!same) slides.value = next
}

/** Read the deck from disk. Throws when there is no usable deck.json. */
const readDeck = async (): Promise<boolean> => {
  const read = await readUndisturbed(() =>
    Promise.allSettled([fetchManifest(), fetchSlides(), fetchThemes()]),
  )
  if (!read) return false
  const [m, s, t] = read
  if (m.status === 'rejected' && !manifest.value) {
    throw new Error(reasonOf('deck.json', m.reason))
  }
  if (s.status === 'rejected') throw s.reason
  const problems = [
    ...(m.status === 'rejected' ? [reasonOf('deck.json', m.reason)] : []),
    ...(t.status === 'rejected' ? [reasonOf('themes', t.reason)] : []),
  ]
  batch(() => {
    if (m.status === 'fulfilled' && !sameJson(manifest.value, m.value)) manifest.value = m.value
    if (t.status === 'fulfilled' && !sameJson(projectThemes.value, t.value)) {
      projectThemes.value = t.value
    }
    adoptSlides(s.value.slides)
    if (!sameJson([...loadErrors.value], [...s.value.unreadable])) {
      loadErrors.value = s.value.unreadable
    }
    if (!sameJson(deckErrors.value, problems)) deckErrors.value = problems

    // Keep the path and slide on screen, unless they are gone.
    const { paths, slide_order } = manifest.value!
    if (!paths[activePathId.value]) activePathId.value = Object.keys(paths)[0] ?? 'full'
    if (!activeSlideId.value || !takenSlideIds().has(activeSlideId.value)) {
      const ids = slideIdsOf(slide_order)
      const first =
        ids.find((id) => slides.value.has(id)) ?? ids.find((id) => takenSlideIds().has(id))
      activeSlideId.value = first ?? null
      activeBlockPath.value = null
    }
    loadError.value = null
  })
  return true
}

const RETRY_MS = 150
let syncTimer: ReturnType<typeof setTimeout> | undefined

/** Follow a change on disk. Bursts are read once, after the editor's own writes. */
export const syncFromDisk = (): void => {
  clearTimeout(syncTimer)
  syncTimer = setTimeout(async () => {
    try {
      if (!(await readDeck())) syncFromDisk()
    } catch (err) {
      // Nothing to show without a deck. Otherwise the viewer went away for a
      // moment: the deck is read again when the connection is back.
      if (!manifest.value) loadError.value = (err as Error).message
    }
  }, RETRY_MS)
}

export const bootstrap = async (): Promise<void> => {
  installWindowListeners()
  onDeckChange(syncFromDisk)
  try {
    await readDeck()
  } catch (err) {
    loadError.value = (err as Error).message
  }
  loaded.value = true
}
