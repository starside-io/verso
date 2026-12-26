import type { ChartUnit } from '@starside-io/verso-schema'

export interface UnitParts {
  prefix: string
  suffix: string
  decimals?: number
}

const CURRENCY = /^([$€£¥₹₩₽₺₫₪]|[A-Z]{1,2}\$)/

export const parseUnit = (unit: ChartUnit | undefined): UnitParts => {
  if (unit === undefined) return { prefix: '', suffix: '' }
  if (typeof unit === 'object') {
    return { prefix: unit.prefix ?? '', suffix: unit.suffix ?? '', decimals: unit.decimals }
  }
  const prefix = CURRENCY.exec(unit)?.[0] ?? ''
  const rest = unit.slice(prefix.length)
  // "12M", "12%", "12ms" read best tight; whole words need a space.
  const word = rest.trim()
  const suffix = /^[a-z]{3,}/i.test(word) || word.includes(' ') ? ` ${word}` : word
  return { prefix, suffix }
}

const group = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const fixed = (abs: number, decimals: number): string => {
  const [int = '0', frac] = abs.toFixed(decimals).split('.')
  return frac ? `${group(int)}.${frac}` : group(int)
}

const COMPACT: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
]

const compact = (abs: number): string => {
  for (let i = 0; i < COMPACT.length; i++) {
    const [size, letter] = COMPACT[i] as [number, string]
    // 999,960 rounds to 1000K, so promote it to 1M.
    if (abs < size * 0.99995) continue
    const scaled = abs / size
    const digits = scaled >= 100 ? scaled.toFixed(0) : scaled.toFixed(1).replace(/\.0$/, '')
    if (digits === '1000' && i > 0) return `1${(COMPACT[i - 1] as [number, string])[1]}`
    return `${digits}${letter}`
  }
  return fixed(abs, 0)
}

const decimalsFor = (values: readonly number[]): number => {
  const max = Math.max(0, ...values.map(Math.abs))
  const cap = max >= 1000 ? 0 : max < 10 ? 2 : 1
  let need = 0
  for (const v of values) {
    let d = 0
    while (d < cap && Math.abs(v - Number(v.toFixed(d))) > 1e-9) d++
    need = Math.max(need, d)
  }
  return need
}

/** U+2212. As wide as a plus sign, unlike a hyphen. */
export const MINUS = '\u2212'

const MAGNITUDE = /^\s*(k|m|mm|mn|b|bn|t|tn|million|billion|thousand|trillion)\b/i

export type Format = (value: number, opts?: { signed?: boolean }) => string

/**
 * Build one formatter for a whole chart so every label shares precision.
 * Compact notation starts at 10,000 and is skipped when the unit already
 * carries a magnitude ("$M"), where 12KM would be nonsense.
 */
export const makeFormat = (unit: ChartUnit | undefined, values: readonly number[]): Format => {
  const { prefix, suffix, decimals } = parseUnit(unit)
  const max = Math.max(0, ...values.map(Math.abs))
  const scaled = MAGNITUDE.test(suffix)
  const useCompact = decimals === undefined && max >= 10_000 && !scaled
  const auto = decimalsFor(values)
  // Money without a magnitude has cents or none: "$2.50", never "$2.5".
  const digits = decimals ?? (auto === 1 && CURRENCY.test(prefix) && !suffix ? 2 : auto)
  return (value, opts) => {
    const abs = Math.abs(value)
    if (abs === 0) return `${prefix}0${scaled ? suffix.replace(MAGNITUDE, '') : suffix}`
    const body = useCompact ? compact(abs) : fixed(abs, digits)
    const sign = !/[1-9]/.test(body) ? '' : value < 0 ? MINUS : opts?.signed ? '+' : ''
    return `${sign}${prefix}${body}${suffix}`
  }
}
