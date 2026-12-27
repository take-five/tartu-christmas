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
  { name: 'On the ice', group: 'River and bridges', from: [215, -6, -34], to: [192, -1.5, -74] },
  { name: "Devil's Bridge", group: 'Old town and Toome hill', from: [-380, 25.9, 105], to: [-388, 28, 131] },
]

/** From here the nightcap of the house is in the picture. */
const NIGHTCAP = { from: at(119, 0.5, -1.7), to: [106, 5.6, -62] }
const own = (view) => ({ ...view, ...(view.group === 'River and parks' && { group: 'River and bridges' }), ...(view.name === 'Leaning House' && NIGHTCAP) })

export const GLOBE_VIEWS = [OWN[0], ...VIEWS.filter(({ from: [x, , z] }) => isUnderGlass(x, z)).map(own), ...OWN.slice(1)]
