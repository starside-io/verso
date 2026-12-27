// Text measurement without a DOM, for charts that are laid out before a browser
// sees them. The space kept for a label is the space it takes, so that charts
// end on the edge of their column.

// Advance widths of the bundled Inter at label sizes, in thousandths of an em.
const GLYPHS =
  '!"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~−…’‘“”€£¥×·ß°'
const REGULAR =
  '257 438 618 629 920 628 280 335 335 487 646 258 446 258 345 623 387 588 609 633 586 604 558 ' +
  '602 604 258 267 646 646 646 517 969 683 647 727 707 591 574 739 727 253 554 655 552 883 734 ' +
  '757 626 757 638 629 630 726 688 984 666 662 622 335 310 335 456 455 286 542 591 550 591 562 ' +
  '316 592 571 226 226 530 226 859 571 577 591 591 359 504 309 571 539 788 528 539 519 408 316 ' +
  '408 646 646 773 230 230 395 395 652 598 535 646 258 598 441'
const BOLD =
  '297 516 638 654 981 661 309 357 357 548 668 294 458 294 377 663 412 615 634 667 612 635 582 ' +
  '635 635 294 300 668 668 668 563 1011 741 654 733 713 607 584 744 734 271 574 704 561 914 745 ' +
  '760 640 763 654 654 653 719 741 1034 720 713 651 357 331 357 476 476 334 568 615 574 615 580 ' +
  '351 616 606 260 260 567 260 899 606 598 615 615 398 542 349 606 579 836 561 580 550 456 361 ' +
  '456 668 668 882 273 273 492 485 674 626 560 668 294 646 449'
const SPACE = { regular: 0.268, bold: 0.227 }
// Optical sizing makes small type a little wider than the tables say.
const SAFETY = 1.01

const table = (widths: string): Map<string, number> => {
  const list = widths.split(' ')
  return new Map([...GLYPHS].map((ch, i) => [ch, Number(list[i]) / 1000]))
}
const regular = table(REGULAR).set(' ', SPACE.regular).set('\u00a0', SPACE.regular)
const bold = table(BOLD).set(' ', SPACE.bold).set('\u00a0', SPACE.bold)

const isWide = (ch: string): boolean => (ch.codePointAt(0) ?? 0) > 0x2e80

const interEm = (text: string, weight: number): number => {
  const share = Math.max(0, Math.min(1, (weight - 400) / 300))
  let em = 0
  // Accents take no width of their own.
  for (const ch of text.normalize('NFD').replace(/\p{M}/gu, '')) {
    const light = regular.get(ch) ?? (isWide(ch) ? 1 : 0.65)
    em += light + ((bold.get(ch) ?? light) - light) * share
  }
  return em * SAFETY
}

// Any other font: a typical grotesque, rounded up a little so that layouts err
// on the side of leaving room.
const NARROW = new Set("iljtfrI.,:;'|!()[]/ ")
const WIDE = new Set('mwMW%@')
const typicalEm = (text: string, weight: number): number => {
  let em = 0
  for (const ch of text) {
    if (NARROW.has(ch)) em += 0.32
    else if (WIDE.has(ch)) em += 0.88
    else if (ch >= '0' && ch <= '9') em += 0.6
    else if (ch >= 'A' && ch <= 'Z') em += 0.69
    else if (isWide(ch)) em += 1
    else em += 0.56
  }
  return em * (weight >= 600 ? 1.05 : 1)
}

let measureEm = interEm

/**
 * Run `draw` with the metrics of the font the chart is set in. Drawing is
 * synchronous, so a module variable spares every helper a font argument.
 */
export const withFont = <T>(family: string | undefined, draw: () => T): T => {
  measureEm = !family || /^\s*["']?Inter\b/i.test(family) ? interEm : typicalEm
  try {
    return draw()
  } finally {
    measureEm = interEm
  }
}

export const textWidth = (text: string, size: number, weight = 400): number =>
  measureEm(text, weight) * size

export const truncate = (text: string, maxWidth: number, size: number, weight = 400): string => {
  if (textWidth(text, size, weight) <= maxWidth) return text
  const chars = [...text]
  while (chars.length > 1 && textWidth(`${chars.join('')}…`, size, weight) > maxWidth) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

/** Greedy word wrap. Whatever does not fit in `maxLines` ends in an ellipsis. */
const greedy = (
  text: string,
  maxWidth: number,
  size: number,
  maxLines: number,
  weight: number,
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

/**
 * Word wrap with lines of about the same length: as many lines as filling them
 * up would take, set in the narrowest width that still does. No word is left
 * alone on the last line when the line above has one to spare.
 */
export const wrap = (
  text: string,
  maxWidth: number,
  size: number,
  maxLines = 2,
  weight = 400,
): string[] => {
  const full = greedy(text, maxWidth, size, maxLines, weight)
  if (full.length < 2 || (full.at(-1) as string).endsWith('\u2026')) return full
  const words = text.split(/\s+/).filter(Boolean)
  let lo = Math.max(...words.map((w) => textWidth(w, size, weight)))
  let hi = maxWidth
  if (lo >= hi) return full
  let best = full
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2
    const rows = greedy(text, mid, size, full.length, weight)
    // Too narrow: the rest was pushed into the last line and cut there.
    if (rows.join(' ') === full.join(' ') && rows.length === full.length) {
      best = rows
      hi = mid
    } else lo = mid
  }
  return best
}
