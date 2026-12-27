import { VIEWS } from '../views.js'
import { place } from '../square/layout.js'
import { isUnderGlass } from './circle.js'

const at = (u, v, y) => {
  const [x, z] = place(u, v)
  return [x, y, z]
}

/** The places of the city that are under the glass, and the first view of the globe before them. */
const OWN = [
  { name: 'The gate', group: 'Raekoja plats', from: at(142.6, 6.6, -1.8), to: at(-10, 0.6, 8) },
  { name: 'On the ice', group: 'River and bridges', from: [178, -6, -18], to: [196, -1.5, -78] },
  { name: "Devil's Bridge", group: 'Old town and Toome hill', from: [-372, 20, 112], to: [-391, 27, 130] },
]

export const GLOBE_VIEWS = [OWN[0], ...VIEWS.filter(({ from: [x, , z] }) => isUnderGlass(x, z)).map((v) => (v.group === 'River and parks' ? { ...v, group: 'River and bridges' } : v)), ...OWN.slice(1)]
