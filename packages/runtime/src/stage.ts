// The design canvas and the stage that scales it. Every slide is laid out at a
// fixed pixel size and never reflows; the stage shrinks or enlarges the
// finished picture to fit its viewport. Present mode, speaker mode, the editor
// preview and the HTML export all use this file.

export interface CanvasSize {
  width: number
  height: number
}

export const DEFAULT_CANVAS: CanvasSize = { width: 1920, height: 1080 }

/** Declarations that tell the slide CSS which canvas it is laid out on. */
export const canvasVars = ({ width, height }: CanvasSize): string =>
  `--canvas-w:${width}px;--canvas-h:${height}px;--canvas-ratio:${width / height}`

/**
 * Markup of a scaled stage around slide HTML. The stage is centred with
 * absolute positioning: a flex container would squeeze the fixed-width stage
 * before the scale is applied and push it off centre.
 */
export const stageHtml = (inner: string, canvas: CanvasSize, className = ''): string =>
  `<div class="verso-viewport${className ? ` ${className}` : ''}" style="${canvasVars(canvas)}" data-canvas="${canvas.width}x${canvas.height}"><div class="verso-stage">${inner}</div></div>`

const canvasOf = (viewport: HTMLElement): CanvasSize => {
  const [width, height] = (viewport.dataset.canvas ?? '').split('x').map(Number)
  return width && height ? { width, height } : DEFAULT_CANVAS
}

/** Scale every stage under `root` to its viewport. */
export const fitStages = (root: ParentNode): void => {
  for (const viewport of root.querySelectorAll<HTMLElement>('.verso-viewport')) {
    const { width, height } = canvasOf(viewport)
    const scale = Math.min(viewport.clientWidth / width, viewport.clientHeight / height)
    if (scale > 0) viewport.style.setProperty('--stage-scale', String(scale))
  }
}
