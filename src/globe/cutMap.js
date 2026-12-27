import * as MODULES from '../landmarks/index.js'
import { isUnderGlass } from './circle.js'

/** Landmarks look for these items by their ids, also when they stand outside the glass. */
const NEEDED = new Set(Object.values(MODULES).flatMap(({ ids, replaces = [] }) => [...ids, ...replaces]))

const any = (points) => points.some(([x, z]) => isUnderGlass(x, z))
const every = (points) => points.every(([x, z]) => isUnderGlass(x, z))
const at = ({ x, z }) => [[x, z]]

/** What must be under the glass for each kind of item. A kind without a rule stays as it is, like the river and the decks. */
const RULES = {
  // Half a house would stand in the glass.
  buildings: ({ ring }) => every(ring),
  trees: ([x, z]) => isUnderGlass(x, z),
  benches: (b) => every(at(b)),
  lamps: (l) => every(at(l)),
  stops: (s) => every(at(s)),
  statues: (s) => every(at(s)),
  roads: ({ line }) => any(line),
  barriers: ({ line }) => every(line),
  grass: ({ ring }) => any(ring),
  courts: ({ ring }) => any(ring),
  playgrounds: ({ ring }) => any(ring),
}

/** The parsed city.json without everything outside the glass. */
export const cutMap = (map) => Object.fromEntries(Object.entries(map).map(([kind, items]) => {
  const rule = RULES[kind]
  return [kind, rule && Array.isArray(items) ? items.filter((item) => NEEDED.has(item.id) || rule(item)) : items]
}))
