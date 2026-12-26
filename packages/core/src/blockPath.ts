// Address of a block inside a slide.
//
//   [2]               third block of `slide.content`
//   [2, 0]            first child of that block (card / panel)
//   ['left', 0]       first block of `slide.slots.left`
//   ['left', 0, 1]    second child of that block
//
// Only the first element may be a slot name. Extending an address is therefore
// always `[...parent, childIndex]`, for both forms.
export type BlockPath = number[] | [slot: string, ...indices: number[]]

/** Split an address into its slot name (undefined for `content`) and indices. */
export const splitBlockPath = (path: BlockPath): { slot?: string; indices: number[] } => {
  const [first, ...rest] = path
  return typeof first === 'string'
    ? { slot: first, indices: rest as number[] }
    : { indices: path as number[] }
}

/** Serialize an address: `0.1` for content blocks, `left:0.1` for slot blocks. */
export const formatBlockPath = (path: BlockPath): string => {
  const { slot, indices } = splitBlockPath(path)
  return slot === undefined ? indices.join('.') : `${slot}:${indices.join('.')}`
}

/** Inverse of `formatBlockPath`. An empty string is the empty address. */
export const parseBlockPath = (raw: string): BlockPath => {
  // Indices never contain a colon, so the last one ends the slot name even if
  // the name itself has colons in it.
  const colon = raw.lastIndexOf(':')
  const tail = raw.slice(colon + 1)
  const indices = tail === '' ? [] : tail.split('.').map((n) => Number.parseInt(n, 10))
  return colon === -1 ? indices : [raw.slice(0, colon), ...indices]
}
