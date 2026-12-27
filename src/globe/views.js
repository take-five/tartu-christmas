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

/** Where the player stands when the page opens, by the number of awake stages: [x, z, height of the ground], and the point to which the view goes. */
const STARTS = [
  [[239.4, -94.6, -3.1], [170, -62, 5]],
  [[227.6, -88.6, -2.6], [170, -62, 5]],
  [[113.5, -46.6, -3.4], [72, -26, 0]],
  [[9.5, -5, 0], [-11, -37, 2]],
  [[-31.4, -98.2, -1.3], [-52, -99, 1]],
  [[-117, -86, 0.8], [-110, -66, 2]],
  [[-151, 10.2, 5.7], [-172, 12, 8]],
  [[-265, 48.6, 16.1], [-281, 54, 19]],
  [[-370, 98.5, 24.5], [-368.6, 80, 26]],
]
/** The first view of the page. It is not one of the places of the town, so its name tells what it is for. */
export function startOf(wake) {
  const awake = wake.stages.filter((stage) => wake.has(stage)).length
  if (awake === STARTS.length) return { ...OWN[0], name: 'The start', group: 'The way' }
  const [[x, z, floor], [tx, tz, ty]] = STARTS[awake]
  return { name: 'The start', group: 'The way', from: [x, floor + 1.7, z], to: [tx, ty, tz] }
}

/** From here the nightcap of the house is in the picture. */
const NIGHTCAP = { from: at(121, 5, -1.7), to: [106.5, 8, -62] }
const own = (view) => ({ ...view, ...(view.group === 'River and parks' && { group: 'River and bridges' }), ...(view.name === 'Leaning House' && NIGHTCAP) })

export const GLOBE_VIEWS = [OWN[0], ...VIEWS.filter(({ from: [x, , z] }) => isUnderGlass(x, z)).map(own), ...OWN.slice(1)]
