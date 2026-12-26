/**
 * Laser-pointer overlay. The presenter holds the left mouse button and drags; a
 * red trail follows the cursor and fades over about 900ms. Nothing is drawn, and
 * no frames are requested, until a drag starts. Returns a cleanup function.
 */
export const mountLaser = (): (() => void) => {
  if (typeof document === 'undefined') return () => {}
  const canvas = document.createElement('canvas')
  canvas.className = 'verso-laser'
  Object.assign(canvas.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '9999',
  })
  // Mount on body so it survives target.innerHTML rewrites on navigate.
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx)
    return () => {
      canvas.remove()
    }

  const resize = () => {
    const dpr = globalThis.devicePixelRatio || 1
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  globalThis.addEventListener?.('resize', resize)

  interface Point {
    x: number
    y: number
    t: number
  }
  const points: Point[] = []
  const TRAIL_MS = 900
  let drawing = false
  let raf = 0

  const render = () => {
    const now = performance.now()
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    // Drop expired points.
    while (points.length > 0 && now - points[0]!.t > TRAIL_MS) points.shift()
    if (points.length > 1) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!
        const b = points[i]!
        const age = now - b.t
        const alpha = Math.max(0, 1 - age / TRAIL_MS)
        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`
        ctx.lineWidth = 4 + alpha * 4
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
      // Bright head dot on the most recent point.
      const head = points[points.length - 1]!
      const headAlpha = Math.max(0, 1 - (now - head.t) / TRAIL_MS)
      ctx.fillStyle = `rgba(239, 68, 68, ${headAlpha})`
      ctx.beginPath()
      ctx.arc(head.x, head.y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
    if (points.length > 0 || drawing) {
      raf = requestAnimationFrame(render)
    } else {
      raf = 0
    }
  }

  const onDown = (e: MouseEvent) => {
    if (e.button !== 0) return
    drawing = true
    points.push({ x: e.clientX, y: e.clientY, t: performance.now() })
    if (!raf) raf = requestAnimationFrame(render)
  }
  const onMove = (e: MouseEvent) => {
    if (!drawing) return
    points.push({ x: e.clientX, y: e.clientY, t: performance.now() })
  }
  const onUp = () => {
    drawing = false
  }

  document.addEventListener('mousedown', onDown)
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
  document.addEventListener('mouseleave', onUp)

  return () => {
    drawing = false
    if (raf) cancelAnimationFrame(raf)
    globalThis.removeEventListener?.('resize', resize)
    document.removeEventListener('mousedown', onDown)
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
    document.removeEventListener('mouseleave', onUp)
    canvas.remove()
  }
}
