import { HARVEY_LEVELS } from '@starside-io/verso-schema'

const TOKEN = new RegExp(`:harvey-(${HARVEY_LEVELS.join('|')}):`, 'y')

// The filled part, clockwise from the top of a circle of radius 10 around 12,12.
const FILL: Record<string, string> = {
  '25': 'M12 12V2A10 10 0 0 1 22 12Z',
  '50': 'M12 2A10 10 0 0 1 12 22Z',
  '75': 'M12 12V2A10 10 0 1 1 2 12Z',
  '100': 'M12 2A10 10 0 0 1 12 22A10 10 0 0 1 12 2Z',
}

/** A Harvey ball. Sized in em and painted by CSS, so it follows the text around it. */
export const harveyBall = (level: string): string =>
  `<svg class="verso-harvey" role="img" aria-label="${level}%" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/>${
    FILL[level] ? `<path d="${FILL[level]}"/>` : ''
  }</svg>`

/** The Harvey ball token that starts at `i`, if any. */
export const matchHarvey = (text: string, i: number): { level: string; length: number } | null => {
  TOKEN.lastIndex = i
  const m = TOKEN.exec(text)
  return m ? { level: m[1] as string, length: m[0].length } : null
}

/** True for a text that is one Harvey ball and nothing else. */
export const isHarveyBall = (text: string): boolean => {
  const t = text.trim()
  return matchHarvey(t, 0)?.length === t.length
}
