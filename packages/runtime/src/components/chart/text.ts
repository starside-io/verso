// Text measurement without a DOM. Advance widths are em fractions of a typical
// grotesque (Helvetica, SF, Segoe), rounded up a little so layouts err on the
// side of leaving room.
const NARROW = new Set("iljtfrI.,:;'|!()[]/ ")
const WIDE = new Set('mwMW%@')

export const textWidth = (text: string, size: number, weight = 400): number => {
  let em = 0
  for (const ch of text) {
    if (NARROW.has(ch)) em += 0.32
    else if (WIDE.has(ch)) em += 0.88
    else if (ch >= '0' && ch <= '9') em += 0.6
    else if (ch >= 'A' && ch <= 'Z') em += 0.69
    else if ((ch.codePointAt(0) ?? 0) > 0x2e80) em += 1
    else em += 0.56
  }
  return em * size * (weight >= 600 ? 1.05 : 1)
}

export const truncate = (text: string, maxWidth: number, size: number, weight = 400): string => {
  if (textWidth(text, size, weight) <= maxWidth) return text
  const chars = [...text]
  while (chars.length > 1 && textWidth(`${chars.join('')}…`, size, weight) > maxWidth) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

/** Greedy word wrap. Whatever does not fit in `maxLines` ends in an ellipsis. */
export const wrap = (
  text: string,
  maxWidth: number,
  size: number,
  maxLines = 2,
  weight = 400,
): string[] => {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (let i = 0; i < words.length; i++) {
    const word = words[i] as string
    const next = current ? `${current} ${word}` : word
    if (!current || textWidth(next, size, weight) <= maxWidth) {
      current = next
      continue
    }
    if (lines.length === maxLines - 1) {
      current = [current, ...words.slice(i)].join(' ')
      break
    }
    lines.push(current)
    current = word
  }
  if (current) lines.push(current)
  return lines.map((l) => truncate(l, maxWidth, size, weight))
}
