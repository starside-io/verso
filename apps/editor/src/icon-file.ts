/**
 * File of a Phosphor icon below the assets directory, or null when the name is
 * not an icon name. Names come from the deck, and "../" in one would point the
 * request, whose answer is inserted as markup, at any other address.
 */
export const iconFile = (name: string, weight: string): string | null => {
  if (!/^[a-z\d-]+$/i.test(name) || !/^[a-z]+$/.test(weight)) return null
  return `${weight}/${weight === 'regular' ? name : `${name}-${weight}`}.svg`
}
