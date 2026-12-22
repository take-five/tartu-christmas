// The last word of these names says what kind of place it is, so the first word is not a given name.
const PLACES = new Set(['plats', 'pst', 'mnt', 'tee', 'kaar', 'põik', 'park'])

/** The text on a street sign, for example "J.Liivi" for Juhan Liivi. The word "tänav" is left out, as on the signs of the old town. */
export function signText(name) {
  const words = name.split(' ')
  const last = words.pop()
  if (PLACES.has(last)) return name
  // A word such as "von" stays whole.
  return words.map((w) => (w[0] === w[0].toLowerCase() ? ` ${w} ` : `${w[0]}.`)).join('') + last
}

/** Bridges are on the map as named roads, and they have no houses. */
export const isStreet = ({ name }) => Boolean(name) && !name.toLowerCase().endsWith('sild')

/** Each text once, in an order that does not depend on the map file. */
export const signTexts = (roads) => [...new Set(roads.filter(isStreet).map((r) => signText(r.name)))].sort()
