import type { Slide } from '@starside-io/verso-schema'
import { escapeText } from './overlays.js'
import { type CanvasSize, stageHtml } from './stage.js'

const formatElapsed = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export interface SpeakerFrame {
  slide: Slide
  /** Current slide, already wrapped for transitions. */
  current: string
  next?: string
  /** 1-based. */
  page: number
  total: number
  canvas: CanvasSize
}

export interface SpeakerView {
  html: (frame: SpeakerFrame) => string
  destroy: () => void
}

/**
 * Speaker view: the current slide, the next one as a real thumbnail, the notes
 * and a timer. The clock starts when the view is created and survives
 * navigation; clicking it starts over.
 */
export const createSpeakerView = (target: HTMLElement): SpeakerView => {
  let startedAt = Date.now()
  // Queried on every tick because navigating rewrites the markup.
  const tick = () => {
    const el = target.querySelector('.verso-speaker-timer-text')
    if (el) el.textContent = formatElapsed(Date.now() - startedAt)
  }
  const onClick = (e: Event) => {
    if (!(e.target as HTMLElement | null)?.closest('[data-verso-timer]')) return
    startedAt = Date.now()
    tick()
  }
  const interval = setInterval(tick, 1000)
  target.addEventListener('click', onClick)

  return {
    html: ({ slide, current, next, page, total, canvas }) => `
      <div class="verso-speaker-main">${stageHtml(current, canvas)}</div>
      <aside class="verso-speaker-side">
        <section class="verso-next">
          <h2>Next</h2>
          ${next ? stageHtml(next, canvas, 'verso-next-slide') : '<p class="verso-next-end">End of deck</p>'}
        </section>
        <section class="verso-notes">
          <h2>Notes</h2>
          <p>${escapeText(slide.notes ?? '') || '<em>No notes.</em>'}</p>
        </section>
        <div class="verso-speaker-bar">
          <button type="button" class="verso-speaker-timer" data-verso-timer title="Click to reset">
            <span class="verso-speaker-timer-text">${formatElapsed(Date.now() - startedAt)}</span>
          </button>
          <span class="verso-speaker-count">${page} / ${total}</span>
        </div>
      </aside>`,
    destroy: () => {
      clearInterval(interval)
      target.removeEventListener('click', onClick)
    },
  }
}
