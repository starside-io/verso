/**
 * Fold one overflow report from the preview into the known overshoots. The
 * preview only measures the slide it shows, so an empty report clears that one.
 * A slide the viewer scaled to fit may be reported without an overshoot: it is
 * not clipped, so it does not count.
 */
export const mergeOverflows = (
  current: Map<string, number>,
  report: unknown,
  activeId: string | null,
): Map<string, number> => {
  if (!Array.isArray(report)) return current
  const entries =
    report.length === 0 && activeId ? [{ slideId: activeId, overshoot: 0 }] : [...report]
  const next = new Map(current)
  for (const entry of entries as ({ slideId?: unknown; overshoot?: unknown } | null)[]) {
    if (typeof entry?.slideId !== 'string') continue
    const overshoot = Math.round(Number(entry.overshoot))
    if (overshoot > 0) next.set(entry.slideId, overshoot)
    else next.delete(entry.slideId)
  }
  const same = next.size === current.size && [...next].every(([id, n]) => current.get(id) === n)
  return same ? current : next
}
