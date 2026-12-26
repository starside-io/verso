export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export const overlaps = (a: Box, b: Box, gap = 0): boolean =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

/**
 * Keep the most important labels and drop the ones that would collide with
 * them. Returns the kept items in their original order.
 */
export const declutter = <T extends { box: Box; priority?: number }>(
  items: readonly T[],
  obstacles: readonly Box[] = [],
  gap = 4,
): T[] => {
  const ranked = [...items].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
  const kept = new Set<T>()
  for (const item of ranked) {
    if (obstacles.some((o) => overlaps(item.box, o))) continue
    if ([...kept].some((k) => overlaps(item.box, k.box, gap))) continue
    kept.add(item)
  }
  return items.filter((i) => kept.has(i))
}

/**
 * Nudge positions apart until neighbours are at least `gap` from each other,
 * staying inside [lo, hi] when there is room. Order is preserved.
 */
export const spread = (
  positions: readonly number[],
  gap: number,
  lo: number,
  hi: number,
): number[] => {
  const order = positions.map((_, i) => i).sort((a, b) => positions[a]! - positions[b]! || a - b)
  // Clusters of touching labels, each centred on the mean of its targets.
  const groups: { members: number[]; mid: number }[] = []
  const half = (g: { members: number[] }) => ((g.members.length - 1) * gap) / 2
  const clamp = (g: { members: number[]; mid: number }) => {
    const mean = g.members.reduce((s, i) => s + positions[i]!, 0) / g.members.length
    g.mid = Math.max(lo + half(g), Math.min(hi - half(g), mean))
  }
  for (const i of order) {
    let g = { members: [i], mid: 0 }
    clamp(g)
    let prev = groups[groups.length - 1]
    while (prev && g.mid - half(g) - (prev.mid + half(prev)) < gap - 1e-6) {
      g = { members: [...prev.members, ...g.members], mid: 0 }
      clamp(g)
      groups.pop()
      prev = groups[groups.length - 1]
    }
    groups.push(g)
  }
  const out = [...positions]
  for (const g of groups) {
    g.members.forEach((m, k) => {
      out[m] = g.mid - half(g) + k * gap
    })
  }
  return out
}
