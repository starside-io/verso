export type Scale = (value: number) => number

export const linear =
  (domain: readonly [number, number], range: readonly [number, number]): Scale =>
  (v) =>
    range[0] + ((v - domain[0]) / (domain[1] - domain[0] || 1)) * (range[1] - range[0])

/** Largest of 1, 2, 2.5, 5, 10 (times a power of ten) that suits `raw`. */
export const niceStep = (raw: number): number => {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const ratio = raw / power
  const nice = ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 2.5 ? 2.5 : ratio <= 5 ? 5 : 10
  return nice * power
}

const clean = (n: number): number => {
  const rounded = Number(n.toPrecision(12))
  return rounded === 0 ? 0 : rounded
}

/** Round tick values that fully cover [min, max]. */
export const niceTicks = (min: number, max: number, count = 4): number[] => {
  const lo = Math.min(min, max)
  const hi = Math.max(min, max)
  if (lo === hi) return lo === 0 ? [0, 1] : niceTicks(Math.min(0, lo), Math.max(0, hi), count)
  const step = niceStep((hi - lo) / Math.max(1, count))
  const first = Math.floor(clean(lo / step))
  const last = Math.ceil(clean(hi / step))
  const out: number[] = []
  for (let i = first; i <= last; i++) out.push(clean(i * step))
  return out
}

/**
 * Round ticks around the data, at the step that leaves the least empty scale:
 * a peak of 104 deserves an axis up to 120, not 150.
 */
export const snugTicks = (min: number, max: number, count = 5): number[] => {
  const data = max - min || 1
  let best: number[] | undefined
  let cost = Number.POSITIVE_INFINITY
  for (const wanted of [count, count + 1, count - 1]) {
    if (wanted < 2) continue
    const ticks = niceTicks(min, max, wanted)
    const span = (ticks.at(-1) as number) - (ticks[0] as number)
    const own = span / data + Math.abs(ticks.length - 1 - count) * 0.06
    if (own < cost - 1e-9) {
      best = ticks
      cost = own
    }
  }
  return best ?? niceTicks(min, max, count)
}

export interface Band {
  /** Width of one slot, gap included. */
  step: number
  /** Width of the mark. */
  size: number
  center: (index: number) => number
}

export const band = (
  count: number,
  start: number,
  end: number,
  fill = 0.64,
  maxSize = Number.POSITIVE_INFINITY,
): Band => {
  const step = (end - start) / Math.max(1, count)
  return {
    step,
    size: Math.min(step * fill, maxSize),
    center: (i) => start + step * (i + 0.5),
  }
}
