import { VIEWS } from '../views.js'
import { place } from '../square/layout.js'
import { isUnderGlass } from './circle.js'

const at = (u, v, y) => {
  const [x, z] = place(u, v)
  return [x, y, z]
}

/** The places of the city that are under the glass, and the first view of the globe before them. */
const OWN = [
  { name: 'The Christmas arch', group: 'Raekoja plats', from: at(145.2, 9.6, -1.7), to: at(-10, -6, 12) },
  { name: 'On the ice', group: 'River and bridges', from: [215, -6, -34], to: [192, -1.5, -74] },
  { name: "Devil's Bridge", group: 'Old town and Toome hill', from: [-380, 25.9, 105], to: [-388, 28, 131] },
]

/** From here the nightcap of the house is in the picture. */
const NIGHTCAP = { from: at(121, 5, -1.7), to: [106.5, 8, -62] }
const own = (view) => ({ ...view, ...(view.group === 'River and parks' && { group: 'River and bridges' }), ...(view.name === 'Leaning House' && NIGHTCAP) })

export const GLOBE_VIEWS = [OWN[0], ...VIEWS.filter(({ from: [x, , z] }) => isUnderGlass(x, z)).map(own), ...OWN.slice(1)]
