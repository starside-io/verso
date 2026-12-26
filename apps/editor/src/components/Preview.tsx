import type { BlockPath } from '@starside-io/verso-runtime'
import { useEffect, useRef } from 'preact/hooks'
import { viewerUrl } from '../api'
import {
  activeBlockPath,
  activePathId,
  activeSlideId,
  editNotice,
  focusedSlot,
  hoveredBlockPath,
  rightTab,
  undo,
  unsavedSlides,
} from '../state'

const PreviewNotice = () => {
  const id = activeSlideId.value
  if (id && unsavedSlides.value.has(id)) {
    return (
      <div class="preview-notice is-error" role="status">
        <span>
          This slide is not saved yet: fix its errors first. The preview shows the last saved
          version.
        </span>
        <button type="button" class="link-btn" onClick={() => void undo()}>
          Undo
        </button>
      </div>
    )
  }
  if (!editNotice.value) return null
  return (
    <div class="preview-notice" role="status">
      <span>{editNotice.value}</span>
      <button type="button" class="link-btn" onClick={() => void undo()}>
        Undo
      </button>
      <button
        type="button"
        class="link-btn"
        onClick={() => {
          editNotice.value = null
        }}
      >
        Dismiss
      </button>
    </div>
  )
}

export const Preview = () => {
  const pathId = activePathId.value
  const slideId = activeSlideId.value
  const blockPath = activeBlockPath.value
  const hoverPath = hoveredBlockPath.value
  // Hover wins over selection so the user gets immediate feedback as they
  // move through the inspector tree.
  const highlightPath = hoverPath ?? blockPath
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const src = viewerUrl(
    slideId ? { path: pathId, slide: slideId, edit: '1' } : { path: pathId, edit: '1' },
  )

  // Receive selection events from the iframe (clicks on blocks).
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; path?: BlockPath | null } | null
      if (!data) return
      if (data.type === 'verso-edit/select') {
        activeBlockPath.value = data.path?.length ? data.path : null
        focusedSlot.value = null
        rightTab.value = 'inspector'
      } else if (data.type === 'verso-edit/hover') {
        hoveredBlockPath.value = data.path?.length ? data.path : null
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const sendHighlight = () => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'verso-edit/highlight', path: hoveredBlockPath.value ?? activeBlockPath.value },
      '*',
    )
  }

  // Push the highlight path to the iframe (hover wins over active selection).
  // biome-ignore lint/correctness/useExhaustiveDependencies: sendHighlight reads the signals behind highlightPath
  useEffect(sendHighlight, [highlightPath])

  return (
    <div class="preview">
      <PreviewNotice />
      <div class="preview-frame-wrap">
        <iframe
          ref={iframeRef}
          class="preview-frame"
          src={src}
          title="Slide preview"
          key={src}
          // Fires on every reload after a save too. The viewer starts listening
          // once it has fetched the deck, a little after `load`.
          onLoad={() => {
            for (const delay of [200, 800]) setTimeout(sendHighlight, delay)
          }}
        />
      </div>
    </div>
  )
}
