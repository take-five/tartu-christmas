import { boxOf } from '../geo/Lookup.js'
import { closestOnSegment, inside } from '../geo/polygon.js'
import { roadWidth } from './roads.js'
import { ASPHALT, SLAB, surfaceOf } from './surfaceKinds.js'

/** Two cars can pass each other between two rows. The map has only the line in the middle. */
const AISLE = 6
/** A lane that ends at the edge of a car park belongs to it. */
const TOUCH = 3

/** Open car parks with a hard surface. */
export const isCarPark = (road) => Boolean(road.area) && road.kind === 'service' && [ASPHALT, SLAB].includes(surfaceOf(road))

const near = (ring, p) => inside(ring, ...p) || ring.some((a, i) => {
  const [x, z] = closestOnSegment(...p, a, ring[(i + 1) % ring.length])
  return Math.hypot(x - p[0], z - p[1]) < TOUCH
})

/** True for a lane between the rows of a car park. */
export function isAisle(road, { roadLookup }) {
  if (road.kind !== 'service' || road.area || road.bridge || surfaceOf(road) !== ASPHALT) return false
  // Each middle is looked up alone, because a lane can go on into another part of the city.
  return road.line.slice(1).some((b, i) => {
    const middle = [0, 1].map((k) => (road.line[i][k] + b[k]) / 2)
    return roadLookup.near(boxOf([middle], TOUCH)).some((r) => isCarPark(r) && near(r.line, middle))
  })
}

/** Width of the asphalt that a plough clears. */
export const clearedWidth = (road, city) => (isAisle(road, city) ? Math.max(AISLE, roadWidth(road)) : roadWidth(road))
