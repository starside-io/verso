import type {
  ChartBlock,
  ContentBlock,
  DriverTreeBlock,
  GanttBlock,
  MatrixBlock,
} from '@starside-io/verso-schema'
import { useRef, useState } from 'preact/hooks'
import { uploadAsset } from '../api'
import { applyGrid, chartToGrid, switchKind } from '../chartGrid'
import { iconFile } from '../icon-file'
import { flashOk, iconPickerCallback, iconPickerOpen, iconPickerSeed, status } from '../state'
import { type TableColumn, formatColumns, formatRows, parseColumns, parseRows } from '../tableText'
import { ChartExtras } from './ChartExtras'
import { DriverTreeForm, GanttForm, MatrixForm } from './ConsultingBlockForms'

type Patch<T> = (next: T) => void

const TONES = ['primary', 'secondary', 'accent', 'muted', 'surface'] as const
const VARIANTS = ['soft', 'solid', 'outline'] as const
const CALLOUT_TONES = ['info', 'warn', 'success', 'danger'] as const
const EMBED_ASPECTS = ['16:9', '4:3', '1:1', '21:9', 'auto'] as const
const ICON_WEIGHTS_LIST = ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'] as const
type IconWeightOpt = (typeof ICON_WEIGHTS_LIST)[number]

// Shared Phosphor SVG cache for the inspector preview tile and the per-bullet
// icon button. Fetches each icon on demand via the URL constant injected by
// vite.config.ts (`__PHOSPHOR_ASSETS_URL__`) which points at Vite's /@fs/
// mount for the resolved phosphor assets dir. This works in both the
// workspace dev tree and any published editor install regardless of how
// npm/pnpm hoisted @phosphor-icons. The browser HTTP cache dedupes
// concurrent fetches; this module-level Map dedupes across re-renders.
declare const __PHOSPHOR_ASSETS_URL__: string
const inspectorSvgCache = new Map<string, string>()
const fetchInspectorIcon = async (name: string, weight: string): Promise<string | null> => {
  const file = iconFile(name, weight)
  if (!file) return null
  try {
    const r = await fetch(`${__PHOSPHOR_ASSETS_URL__}/${file}`)
    if (!r.ok) return null
    return await r.text()
  } catch {
    return null
  }
}

// Kick off an SVG fetch if not already cached. Returns immediately; the
// component re-renders via `force` once the fetch resolves.
const ensureInspectorIcon = (
  name: string,
  weight: string,
  force: (updater: (n: number) => number) => void,
): void => {
  const key = `${weight}/${name}`
  if (inspectorSvgCache.has(key)) return
  // Mark as in-flight so concurrent calls don't fire duplicate fetches.
  inspectorSvgCache.set(key, '')
  void fetchInspectorIcon(name, weight).then((svg) => {
    inspectorSvgCache.set(key, svg ?? '')
    force((n) => n + 1)
  })
}

const IconPreview = ({ name, weight }: { name: string; weight: IconWeightOpt }) => {
  const key = `${weight}/${name}`
  const cached = inspectorSvgCache.get(key)
  const [, force] = useState(0)
  if (!name) {
    return (
      <span aria-hidden="true" style={{ opacity: 0.4 }}>
        ?
      </span>
    )
  }
  if (cached === undefined) {
    ensureInspectorIcon(name, weight, force)
    return (
      <span aria-hidden="true" style={{ opacity: 0.3 }}>
        …
      </span>
    )
  }
  if (cached === '') {
    return (
      <span aria-hidden="true" style={{ opacity: 0.3 }}>
        ?
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted Phosphor SVGs only
      dangerouslySetInnerHTML={{ __html: cached }}
      style={{ display: 'inline-flex', width: '24px', height: '24px' }}
    />
  )
}

// Smaller variant for per-bullet icon buttons. Shows a "+" placeholder when
// no icon is set instead of the "?" used for the standalone IconBlock form,
// because the bullet case starts empty by default and "+" reads as "add one".
const BulletItemIconPreview = ({
  name,
  weight,
}: {
  name: string
  weight: IconWeightOpt
}) => {
  const key = `${weight}/${name}`
  const cached = inspectorSvgCache.get(key)
  const [, force] = useState(0)
  if (!name) {
    return (
      <span aria-hidden="true" class="form-bullet-icon-placeholder">
        +
      </span>
    )
  }
  if (cached === undefined) {
    ensureInspectorIcon(name, weight, force)
    return (
      <span aria-hidden="true" style={{ opacity: 0.3 }}>
        …
      </span>
    )
  }
  if (cached === '') {
    return (
      <span aria-hidden="true" class="form-bullet-icon-placeholder">
        ?
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted Phosphor SVGs only
      dangerouslySetInnerHTML={{ __html: cached }}
      style={{ display: 'inline-flex', width: '18px', height: '18px' }}
    />
  )
}

interface FormProps {
  block: ContentBlock
  onChange: Patch<ContentBlock>
}

const TextRow = ({
  label,
  value,
  onInput,
  multiline,
  rows = 3,
  mono,
}: {
  label: string
  value: string
  onInput: (v: string) => void
  multiline?: boolean
  rows?: number
  /** Fixed-width font and no spell check. Data also keeps one row per line. */
  mono?: 'code' | 'data'
}) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: label wraps a conditional input/textarea; Biome can't see through the ternary
  <label class="form-row">
    <span class="form-label">{label}</span>
    {multiline ? (
      <textarea
        class={`form-input form-textarea${mono ? ' form-mono' : ''}`}
        value={value}
        onInput={(e) => onInput((e.currentTarget as HTMLTextAreaElement).value)}
        rows={rows}
        spellcheck={!mono}
        wrap={mono === 'data' ? 'off' : undefined}
      />
    ) : (
      <input
        class="form-input"
        type="text"
        value={value}
        onInput={(e) => onInput((e.currentTarget as HTMLInputElement).value)}
      />
    )}
  </label>
)

const SelectRow = <T extends string>({
  label,
  value,
  options,
  onInput,
  required,
}: {
  label: string
  value: T | undefined
  options: readonly T[]
  onInput: (v: T) => void
  /** Leave out the "(default)" choice, for fields that always have a value. */
  required?: boolean
}) => (
  <label class="form-row">
    <span class="form-label">{label}</span>
    <select
      class="form-input"
      value={value ?? ''}
      onChange={(e) => onInput((e.currentTarget as HTMLSelectElement).value as T)}
    >
      {!required && <option value="">(default)</option>}
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  </label>
)

// Textarea over a structured value. The draft is kept as typed, and is only
// replaced when the block changes from outside (undo, JSON panel), so half
// written input such as a trailing "|" survives a re-render.
const DraftArea = <T,>({
  label,
  value,
  format,
  parse,
  onChange,
  rows,
  mono,
}: {
  label: string
  value: T
  format: (v: T) => string
  parse: (text: string) => T
  onChange: (v: T) => void
  rows: number
  mono?: 'data'
}) => {
  const [draft, setDraft] = useState(() => format(value))
  const current = format(value)
  const shown = format(parse(draft)) === current ? draft : current
  return (
    <TextRow
      label={label}
      value={shown}
      multiline={rows > 1}
      mono={mono}
      rows={rows}
      onInput={(text) => {
        setDraft(text)
        onChange(parse(text))
      }}
    />
  )
}

const CheckRow = ({
  label,
  value,
  onInput,
}: {
  label: string
  value: boolean
  onInput: (v: boolean) => void
}) => (
  <label class="form-check">
    <input
      type="checkbox"
      checked={value}
      onChange={(e) => onInput((e.currentTarget as HTMLInputElement).checked)}
    />
    {label}
  </label>
)

// "1, 3" to [0, 2]. The form counts from 1, the JSON from 0.
const formatIndexes = (v: number[] | undefined): string => (v ?? []).map((n) => n + 1).join(', ')
const parseIndexes = (text: string): number[] | undefined => {
  const out = text
    .split(/[\s,]+/)
    .map((n) => Number.parseInt(n, 10) - 1)
    .filter((n) => n >= 0)
  return out.length ? out : undefined
}

// Image src input with drag-drop upload + a "Browse…" button. Drops a file
// onto the dropzone (or picks one via the file dialog), uploads it through
// /__verso/asset/, and writes the returned project-relative path back into
// the slide's image.src. The text input remains usable for remote URLs.
const ImageSrcRow = ({
  value,
  onChange,
}: {
  value: string
  onChange: (next: string) => void
}) => {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [hover, setHover] = useState(false)

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return
    const file = files[0]
    if (!file) return
    if (!/^image\//.test(file.type)) {
      status.value = { kind: 'error', message: `Not an image: ${file.name}` }
      return
    }
    setBusy(true)
    status.value = { kind: 'saving', message: `Uploading ${file.name}…` }
    try {
      const result = await uploadAsset(file)
      onChange(result.path)
      flashOk(`Uploaded ${result.path}`, 2500)
    } catch (err) {
      status.value = { kind: 'error', message: `Upload failed: ${(err as Error).message}` }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <label class="form-row">
        <span class="form-label">src</span>
        <input
          class="form-input"
          type="text"
          value={value}
          onInput={(e) => onChange((e.currentTarget as HTMLInputElement).value)}
          placeholder="assets/foo.png or https://…"
        />
      </label>
      <div
        class={`image-dropzone${hover ? ' is-hover' : ''}${busy ? ' is-busy' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          if (!hover) setHover(true)
        }}
        onDragLeave={() => setHover(false)}
        onDrop={(e) => {
          e.preventDefault()
          setHover(false)
          void handleFiles(e.dataTransfer?.files ?? null)
        }}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click()
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp,image/avif"
          style="display:none"
          onChange={(e) => void handleFiles((e.currentTarget as HTMLInputElement).files)}
        />
        <span class="image-dropzone-label">
          {busy ? 'Uploading…' : 'Drop image here, or click to browse'}
        </span>
        <span class="image-dropzone-hint">
          Saved to <code>assets/</code> in the project root.
        </span>
      </div>
    </>
  )
}

const CHART_KIND_OPTIONS = [
  'column',
  'bar',
  'stacked-column',
  'stacked-bar',
  'line',
  'area',
  'donut',
  'waterfall',
  'scatter',
] as const
const CHART_ASPECT_OPTIONS = ['16:9', '4:3', '1:1', '21:9'] as const

const SORTABLE_KINDS = ['column', 'bar', 'stacked-column', 'stacked-bar', 'donut']

const toList = (v: string | string[] | undefined): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v]

/** Tick any of the names; the rest of the chart turns grey. */
const NameChecks = ({
  label,
  names,
  value,
  onChange,
}: {
  label: string
  names: string[]
  value: string | string[] | undefined
  onChange: (next: string | string[] | undefined) => void
}) => {
  const ticked = toList(value)
  return (
    <div class="form-row">
      <span class="form-label">{label}</span>
      <div class="form-checks">
        {names.map((name) => (
          <label key={name} class="form-check">
            <input
              type="checkbox"
              checked={ticked.includes(name)}
              onChange={(e) => {
                const on = e.currentTarget.checked
                const next = names.filter((n) => (n === name ? on : ticked.includes(n)))
                onChange(next.length > 1 ? next : next[0])
              }}
            />
            {name}
          </label>
        ))}
      </div>
    </div>
  )
}

// The grid keeps its own draft: half-typed rows are not valid data yet, and
// re-serializing them on every keystroke would fight the cursor. The draft is
// dropped when the chart's data changes from elsewhere (undo, JSON panel).
const ChartDataRow = ({
  block,
  onChange,
}: { block: ChartBlock; onChange: Patch<ContentBlock> }) => {
  const [draft, setDraft] = useState<{ text: string; grid: string; error?: string } | null>(null)
  const grid = chartToGrid(block)
  const live = draft?.grid === grid ? draft : null
  return (
    <>
      <TextRow
        label="Data"
        value={live?.text ?? grid}
        multiline
        mono="data"
        rows={Math.min(12, Math.max(5, grid.split('\n').length + 1))}
        onInput={(text) => {
          const next = applyGrid(block, text)
          if ('error' in next) {
            setDraft({ text, grid, error: next.error })
            return
          }
          setDraft({ text, grid: chartToGrid(next.block) })
          onChange(next.block as ContentBlock)
        }}
      />
      {live?.error ? (
        <p class="form-error">Not applied. {live.error}</p>
      ) : (
        <p class="form-note">
          {block.kind === 'scatter'
            ? 'One point per line: label, x, y, size (size is optional).'
            : 'First line: categories. Then one line per series: name, value, value. Leave a value empty when it is missing. Cells pasted from a spreadsheet work too.'}
        </p>
      )}
    </>
  )
}

const ChartForm = ({ block, onChange }: { block: ChartBlock; onChange: Patch<ContentBlock> }) => {
  const patch = (next: Partial<ChartBlock>) => {
    const merged: Record<string, unknown> = { ...block, ...next }
    for (const key of Object.keys(next)) if (merged[key] === undefined) delete merged[key]
    onChange(merged as ContentBlock)
  }
  const scatter = block.kind === 'scatter'
  const names = scatter
    ? (block.points ?? []).flatMap((p) => (p.label ? [p.label] : []))
    : (block.categories ?? [])
  const seriesNames = (block.series ?? []).map((s) => s.name).filter(Boolean)
  const setHighlight = (next: NonNullable<ChartBlock['highlight']>) => {
    const { category, series } = { ...block.highlight, ...next }
    patch({
      highlight:
        category || series
          ? { ...(category ? { category } : {}), ...(series ? { series } : {}) }
          : undefined,
    })
  }
  return (
    <>
      <SelectRow
        label="Kind"
        required
        value={block.kind}
        options={CHART_KIND_OPTIONS}
        onInput={(v) => onChange(switchKind(block, v) as ContentBlock)}
      />
      <ChartDataRow block={block} onChange={onChange} />
      <TextRow
        label="Title (optional)"
        value={block.title ?? ''}
        onInput={(v) => patch({ title: v || undefined })}
      />
      {typeof block.unit === 'object' ? (
        <p class="form-note">The unit has a custom prefix or suffix. Edit it in the JSON panel.</p>
      ) : (
        <TextRow
          label="Unit, such as %, $M or users"
          value={block.unit ?? ''}
          onInput={(v) => patch({ unit: v || undefined })}
        />
      )}
      {names.length > 0 && (
        <NameChecks
          label={scatter ? 'Highlight points' : 'Highlight categories'}
          names={names}
          value={block.highlight?.category}
          onChange={(category) => setHighlight({ category })}
        />
      )}
      {!scatter && seriesNames.length > 1 && (
        <NameChecks
          label="Highlight series"
          names={seriesNames}
          value={block.highlight?.series}
          onChange={(series) => setHighlight({ series })}
        />
      )}
      <div class="form-checks">
        <CheckRow
          label="Value labels"
          value={block.value_labels !== false}
          onInput={(v) => patch({ value_labels: v ? undefined : false })}
        />
        {block.kind !== 'donut' && (
          <CheckRow
            label="Value axis"
            value={scatter ? block.y_axis?.show !== false : block.y_axis?.show === true}
            onInput={(v) => patch({ y_axis: { ...block.y_axis, show: v } })}
          />
        )}
      </div>
      <SelectRow
        label="Legend"
        value={block.legend}
        options={['auto', 'none', 'top', 'right'] as const}
        onInput={(v) => patch({ legend: v || undefined })}
      />
      {SORTABLE_KINDS.includes(block.kind) && block.forecast_from === undefined && (
        <SelectRow
          label="Sort"
          value={block.sort}
          options={['none', 'asc', 'desc'] as const}
          onInput={(v) => patch({ sort: v || undefined })}
        />
      )}
      <ChartExtras block={block} onChange={(next) => onChange(next as ContentBlock)} />
      <SelectRow
        label="Aspect"
        value={block.aspect}
        options={CHART_ASPECT_OPTIONS}
        onInput={(v) => patch({ aspect: v || undefined })}
      />
      <TextRow
        label="Source"
        value={block.source ?? ''}
        onInput={(v) => patch({ source: v || undefined })}
      />
      <p class="form-note">Edit annotations, series tones and axis limits in the JSON panel.</p>
    </>
  )
}

export const BlockForm = ({ block, onChange }: FormProps) => {
  switch (block.type) {
    case 'heading':
      return (
        <>
          <TextRow
            label="Text"
            value={(block as any).text ?? ''}
            onInput={(v) => onChange({ ...block, text: v } as ContentBlock)}
          />
          <SelectRow
            label="Level"
            value={String((block as any).level ?? 2) as '1' | '2' | '3'}
            options={['1', '2', '3'] as const}
            onInput={(v) => onChange({ ...block, level: Number(v) || 2 } as ContentBlock)}
          />
        </>
      )

    case 'text':
      return (
        <TextRow
          label="Text"
          value={(block as any).text ?? ''}
          multiline
          onInput={(v) => onChange({ ...block, text: v } as ContentBlock)}
        />
      )

    case 'bullets': {
      // Items can be plain strings OR { text, icon?, iconWeight?, iconTone? }.
      // The form edits the text only; per-item icons live in the JSON panel
      // until we ship a dedicated per-item icon picker. We preserve any icon
      // metadata when the user edits the text so it isn't lost.
      type BulletItem =
        | string
        | {
            text: string
            icon?: string
            iconWeight?: string
            iconTone?: string
            children?: unknown[]
          }
      const items = ((block as any).items as BulletItem[]) ?? []
      const textOf = (it?: BulletItem): string =>
        typeof it === 'object' ? (it.text ?? '') : (it ?? '')
      const iconOf = (it?: BulletItem): string => (typeof it === 'object' ? (it.icon ?? '') : '')
      const weightOf = (it?: BulletItem): string =>
        typeof it === 'object' ? (it.iconWeight ?? 'regular') : 'regular'
      const update = (next: BulletItem[]) => onChange({ ...block, items: next } as ContentBlock)
      // Open the icon picker for a specific bullet item. On select, convert
      // the item to object form (preserving text + any prior icon metadata)
      // and write the chosen icon name + weight. Clearing returns to string
      // form when no other metadata is set.
      const openItemIconPicker = (i: number) => {
        const cur = items[i] ?? ''
        const curText = textOf(cur)
        iconPickerSeed.value = { name: iconOf(cur), weight: weightOf(cur) }
        iconPickerCallback.value = ({ name, weight }) => {
          const next = items.slice()
          const obj = typeof cur === 'string' ? { text: curText } : { ...cur }
          obj.text = curText
          obj.icon = name
          obj.iconWeight = weight
          next[i] = obj
          update(next)
        }
        iconPickerOpen.value = true
      }
      const clearItemIcon = (i: number) => {
        const cur = items[i]
        if (typeof cur !== 'object' || cur === null) return
        const next = items.slice()
        const { icon: _icon, iconWeight: _iw, iconTone: _it, ...rest } = cur
        // If text is the only remaining field, collapse back to a plain string
        // for a cleaner JSON shape.
        const remainingKeys = Object.keys(rest).filter((k) => k !== 'text')
        next[i] = remainingKeys.length === 0 ? (rest.text ?? '') : (rest as BulletItem)
        update(next)
      }
      return (
        <div class="form-list">
          <span class="form-label">Items</span>
          {items.map((it, i) => {
            const itemIcon = iconOf(it)
            const itemWeight = weightOf(it)
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: bullets have no id, and a key made of the text would drop focus on every keystroke
              <div class="form-list-row form-bullet-row" key={i}>
                <input
                  class="form-input"
                  type="text"
                  value={textOf(it)}
                  onInput={(e) => {
                    const newText = (e.currentTarget as HTMLInputElement).value
                    const next = items.slice()
                    const cur = items[i]
                    next[i] =
                      typeof cur === 'string' || cur === undefined
                        ? newText
                        : { ...cur, text: newText }
                    update(next)
                  }}
                />
                <button
                  type="button"
                  class={`form-bullet-icon-btn${itemIcon ? ' is-set' : ''}`}
                  title={
                    itemIcon ? `Icon: ${itemIcon} (${itemWeight}). Click to change.` : 'Add an icon'
                  }
                  onClick={() => openItemIconPicker(i)}
                  aria-label={itemIcon ? `Change icon (currently ${itemIcon})` : 'Add an icon'}
                >
                  <BulletItemIconPreview name={itemIcon} weight={itemWeight as IconWeightOpt} />
                </button>
                {itemIcon && (
                  <button
                    type="button"
                    class="form-icon-btn"
                    title="Remove icon"
                    onClick={() => clearItemIcon(i)}
                  >
                    ⌀
                  </button>
                )}
                <button
                  type="button"
                  class="form-icon-btn"
                  title="Remove bullet"
                  onClick={() => update(items.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </div>
            )
          })}
          <button
            type="button"
            class="form-add-btn"
            onClick={() => update([...items, 'New bullet'])}
          >
            + Add bullet
          </button>
          {items.some((it) => typeof it === 'object' && it.children?.length) && (
            <p class="form-note">Nested bullets are kept. Edit them in the JSON panel.</p>
          )}
        </div>
      )
    }

    case 'image':
      return (
        <>
          <ImageSrcRow
            value={(block as any).src ?? ''}
            onChange={(src) => onChange({ ...block, src } as ContentBlock)}
          />
          <TextRow
            label="alt"
            value={(block as any).alt ?? ''}
            onInput={(v) => onChange({ ...block, alt: v } as ContentBlock)}
          />
          <TextRow
            label="caption"
            value={(block as any).caption ?? ''}
            onInput={(v) => onChange({ ...block, caption: v } as ContentBlock)}
          />
        </>
      )

    case 'quote':
      return (
        <>
          <TextRow
            label="Quote"
            value={(block as any).text ?? ''}
            multiline
            onInput={(v) => onChange({ ...block, text: v } as ContentBlock)}
          />
          <TextRow
            label="Attribution"
            value={(block as any).attribution ?? ''}
            onInput={(v) => onChange({ ...block, attribution: v } as ContentBlock)}
          />
        </>
      )

    case 'code':
      return (
        <>
          <TextRow
            label="Language"
            value={(block as any).language ?? ''}
            onInput={(v) => onChange({ ...block, language: v } as ContentBlock)}
          />
          <TextRow
            label="Source"
            value={(block as any).source ?? ''}
            multiline
            mono="code"
            rows={8}
            onInput={(v) => onChange({ ...block, source: v } as ContentBlock)}
          />
        </>
      )

    case 'embed':
      return (
        <>
          <TextRow
            label="URL"
            value={(block as any).src ?? ''}
            onInput={(v) => onChange({ ...block, src: v } as ContentBlock)}
          />
          <TextRow
            label="Title"
            value={(block as any).title ?? ''}
            onInput={(v) => onChange({ ...block, title: v } as ContentBlock)}
          />
          <SelectRow
            label="Aspect"
            value={(block as any).aspect ?? '16:9'}
            options={EMBED_ASPECTS}
            onInput={(v) => onChange({ ...block, aspect: v } as ContentBlock)}
          />
          <TextRow
            label="Fallback image"
            value={(block as any).fallback_src ?? ''}
            onInput={(v) => onChange({ ...block, fallback_src: v } as ContentBlock)}
          />
          <TextRow
            label="Fallback text"
            value={(block as any).fallback_text ?? ''}
            multiline
            onInput={(v) => onChange({ ...block, fallback_text: v } as ContentBlock)}
          />
        </>
      )

    case 'chart':
      return <ChartForm block={block as ChartBlock} onChange={onChange} />

    case 'callout':
      return (
        <>
          <SelectRow
            label="Tone"
            value={(block as any).tone}
            options={CALLOUT_TONES}
            onInput={(v) => onChange({ ...block, tone: v } as ContentBlock)}
          />
          <TextRow
            label="Text"
            value={(block as any).text ?? ''}
            multiline
            onInput={(v) => onChange({ ...block, text: v } as ContentBlock)}
          />
        </>
      )

    case 'icon': {
      const iconName = ((block as any).name as string | undefined) ?? ''
      const iconWeight = ((block as any).weight as string | undefined) ?? 'regular'
      const openPicker = () => {
        iconPickerSeed.value = { name: iconName, weight: iconWeight }
        iconPickerCallback.value = ({ name, weight }) => {
          onChange({ ...block, name, weight } as ContentBlock)
        }
        iconPickerOpen.value = true
      }
      return (
        <>
          <div class="form-row icon-block-picker-row">
            <span class="form-label">Icon</span>
            <button
              type="button"
              class="icon-block-picker-btn"
              onClick={openPicker}
              aria-label="Browse icons"
            >
              <span class="icon-block-picker-preview">
                <IconPreview name={iconName} weight={iconWeight as IconWeightOpt} />
              </span>
              <span class="icon-block-picker-meta">
                <span class="icon-block-picker-name">{iconName || 'Pick an icon…'}</span>
                <span class="icon-block-picker-weight">{iconWeight}</span>
              </span>
              <span class="icon-block-picker-action">Browse</span>
            </button>
          </div>
          <SelectRow
            label="Weight"
            value={(block as any).weight ?? 'regular'}
            options={ICON_WEIGHTS_LIST}
            onInput={(v) => onChange({ ...block, weight: v } as ContentBlock)}
          />
          <label class="form-row">
            <span class="form-label">Size (px)</span>
            <input
              class="form-input"
              type="number"
              min={8}
              max={512}
              step={4}
              value={(block as any).size ?? 32}
              onInput={(e) => {
                const n = Number.parseInt((e.currentTarget as HTMLInputElement).value, 10)
                if (Number.isFinite(n) && n > 0) {
                  onChange({ ...block, size: n } as ContentBlock)
                }
              }}
            />
          </label>
          <SelectRow
            label="Tone"
            value={(block as any).tone ?? 'primary'}
            options={TONES}
            onInput={(v) => onChange({ ...block, tone: v } as ContentBlock)}
          />
          <TextRow
            label="Label (optional)"
            value={(block as any).label ?? ''}
            onInput={(v) => onChange({ ...block, label: v.trim() || undefined } as ContentBlock)}
          />
        </>
      )
    }

    case 'badge':
      return (
        <>
          <TextRow
            label="Text"
            value={(block as any).text ?? ''}
            onInput={(v) => onChange({ ...block, text: v } as ContentBlock)}
          />
          <SelectRow
            label="Tone"
            value={(block as any).tone}
            options={TONES}
            onInput={(v) => onChange({ ...block, tone: v } as ContentBlock)}
          />
          <SelectRow
            label="Variant"
            value={(block as any).variant}
            options={VARIANTS}
            onInput={(v) => onChange({ ...block, variant: v } as ContentBlock)}
          />
        </>
      )

    case 'accent-bar':
      return (
        <>
          <SelectRow
            label="Tone"
            value={(block as any).tone}
            options={TONES}
            onInput={(v) => onChange({ ...block, tone: v } as ContentBlock)}
          />
          <SelectRow
            label="Size"
            value={(block as any).size}
            options={['thin', 'thick'] as const}
            onInput={(v) => onChange({ ...block, size: v } as ContentBlock)}
          />
          <SelectRow
            label="Orientation"
            value={(block as any).orientation}
            options={['horizontal', 'vertical'] as const}
            onInput={(v) => onChange({ ...block, orientation: v } as ContentBlock)}
          />
        </>
      )

    case 'divider':
      return (
        <SelectRow
          label="Tone"
          value={(block as any).tone}
          options={TONES}
          onInput={(v) => onChange({ ...block, tone: v } as ContentBlock)}
        />
      )

    case 'card':
    case 'panel': {
      const cardIconName = ((block as any).icon as string | undefined) ?? ''
      const cardIconWeight = ((block as any).iconWeight as string | undefined) ?? 'regular'
      const openCardIconPicker = () => {
        iconPickerSeed.value = { name: cardIconName, weight: cardIconWeight }
        iconPickerCallback.value = ({ name, weight }) => {
          onChange({ ...block, icon: name, iconWeight: weight } as ContentBlock)
        }
        iconPickerOpen.value = true
      }
      const clearCardIcon = () => {
        const { icon: _i, iconWeight: _w, iconTone: _t, ...rest } = block as any
        onChange(rest as ContentBlock)
      }
      return (
        <>
          <SelectRow
            label="Tone"
            value={(block as any).tone}
            options={TONES}
            onInput={(v) => onChange({ ...block, tone: v } as ContentBlock)}
          />
          <SelectRow
            label="Variant"
            value={(block as any).variant}
            options={VARIANTS}
            onInput={(v) => onChange({ ...block, variant: v } as ContentBlock)}
          />
          {block.type === 'card' && (
            <SelectRow
              label="Padding"
              value={(block as any).padding}
              options={['none', 'sm', 'md', 'lg'] as const}
              onInput={(v) => onChange({ ...block, padding: v } as ContentBlock)}
            />
          )}
          {block.type === 'panel' && (
            <SelectRow
              label="Bleed"
              value={(block as any).bleed}
              options={['none', 'left', 'right', 'top', 'bottom', 'all'] as const}
              onInput={(v) => onChange({ ...block, bleed: v } as ContentBlock)}
            />
          )}
          {block.type === 'card' && (
            <>
              <TextRow
                label="Header (optional)"
                value={(block as any).header ?? ''}
                onInput={(v) => {
                  const trimmed = v.trim()
                  if (trimmed) {
                    onChange({ ...block, header: v } as ContentBlock)
                  } else {
                    const { header: _h, ...rest } = block as any
                    onChange(rest as ContentBlock)
                  }
                }}
              />
              <div class="form-row icon-block-picker-row">
                <span class="form-label">Icon</span>
                <button
                  type="button"
                  class="icon-block-picker-btn"
                  onClick={openCardIconPicker}
                  aria-label="Browse icons for card"
                >
                  <span class="icon-block-picker-preview">
                    <IconPreview name={cardIconName} weight={cardIconWeight as IconWeightOpt} />
                  </span>
                  <span class="icon-block-picker-meta">
                    <span class="icon-block-picker-name">{cardIconName || 'Pick an icon…'}</span>
                    <span class="icon-block-picker-weight">{cardIconWeight}</span>
                  </span>
                  <span class="icon-block-picker-action">Browse</span>
                </button>
              </div>
              {cardIconName && (
                <>
                  <SelectRow
                    label="Icon tone"
                    value={(block as any).iconTone ?? (block as any).tone ?? 'primary'}
                    options={TONES}
                    onInput={(v) => onChange({ ...block, iconTone: v } as ContentBlock)}
                  />
                  <button type="button" class="form-clear-btn" onClick={clearCardIcon}>
                    Remove icon
                  </button>
                </>
              )}
            </>
          )}
          <p class="form-hint">
            Pick a block inside this {block.type} in the tree above to edit it.
          </p>
        </>
      )
    }

    case 'table': {
      const b = block as any
      const set = (patch: Record<string, unknown>) => onChange({ ...b, ...patch } as ContentBlock)
      const columns = (b.columns as TableColumn[]) ?? []
      return (
        <>
          <TextRow
            label="Caption"
            value={b.caption ?? ''}
            onInput={(v) => set({ caption: v || undefined })}
          />
          <DraftArea
            label="Columns"
            value={columns}
            format={formatColumns}
            parse={(text) => parseColumns(text, columns)}
            onChange={(next) => set({ columns: next })}
            rows={2}
            mono="data"
          />
          <DraftArea
            label="Rows"
            value={(b.rows as string[][]) ?? []}
            format={formatRows}
            parse={parseRows}
            onChange={(next) => set({ rows: next })}
            rows={8}
            mono="data"
          />
          <p class="form-hint">
            One row per line, cells separated by <code>|</code>. Write <code>\|</code> for a literal
            pipe. Column alignment and width are edited in the JSON panel.
          </p>
          <SelectRow
            label="Density"
            value={b.density}
            options={['normal', 'compact'] as const}
            onInput={(v) => set({ density: v || undefined })}
          />
          <DraftArea
            label="Highlight rows"
            value={b.highlight_rows as number[] | undefined}
            format={formatIndexes}
            parse={parseIndexes}
            onChange={(v) => set({ highlight_rows: v })}
            rows={1}
          />
          <DraftArea
            label="Highlight columns"
            value={b.highlight_columns as number[] | undefined}
            format={formatIndexes}
            parse={parseIndexes}
            onChange={(v) => set({ highlight_columns: v })}
            rows={1}
          />
          <CheckRow
            label="Last row is a total"
            value={b.total_row === true}
            onInput={(v) => set({ total_row: v || undefined })}
          />
          <CheckRow
            label="Zebra rows"
            value={b.zebra === true}
            onInput={(v) => set({ zebra: v || undefined })}
          />
        </>
      )
    }

    case 'svg': {
      const b = block as any
      const set = (patch: Record<string, unknown>) => onChange({ ...b, ...patch } as ContentBlock)
      return (
        <>
          <TextRow
            label="Source"
            value={b.source ?? ''}
            multiline
            mono="code"
            rows={12}
            onInput={(v) => set({ source: v })}
          />
          <TextRow
            label="Description (alt text)"
            value={b.alt ?? ''}
            onInput={(v) => set({ alt: v || undefined })}
          />
          <TextRow
            label="Width"
            value={b.width ?? ''}
            onInput={(v) => set({ width: v || undefined })}
          />
          <TextRow
            label="Height"
            value={b.height ?? ''}
            onInput={(v) => set({ height: v || undefined })}
          />
          <p class="form-hint">
            Use theme colors such as <code>var(--color-primary)</code>. Scripts and event handlers
            are removed when the slide renders.
          </p>
        </>
      )
    }

    case 'html': {
      const b = block as any
      const set = (patch: Record<string, unknown>) => onChange({ ...b, ...patch } as ContentBlock)
      return (
        <>
          <TextRow
            label="Source"
            value={b.source ?? ''}
            multiline
            mono="code"
            rows={12}
            onInput={(v) => set({ source: v })}
          />
          <TextRow
            label="CSS (applies to this block only)"
            value={b.css ?? ''}
            multiline
            mono="code"
            rows={8}
            onInput={(v) => set({ css: v || undefined })}
          />
          <p class="form-hint">
            Use theme colors such as <code>var(--color-primary)</code>. Scripts, forms and event
            handlers are removed when the slide renders.
          </p>
        </>
      )
    }

    case 'matrix':
      return <MatrixForm block={block as MatrixBlock} onChange={onChange} />
    case 'gantt':
      return <GanttForm block={block as GanttBlock} onChange={onChange} />
    case 'driver-tree':
      return <DriverTreeForm block={block as DriverTreeBlock} onChange={onChange} />

    default:
      return <p class="form-hint">No form for type "{block.type}". Edit it via the JSON panel.</p>
  }
}
