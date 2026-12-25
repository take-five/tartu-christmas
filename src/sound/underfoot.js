import { inside, distanceToSegment } from '../geo/polygon.js'
import { hasVehicles, roadWidth } from '../city/roads.js'
import { SOFT, surfaceOf } from '../city/surfaces.js'
import { swept } from '../city/wear.js'
import { ROOMS } from '../rooms/list.js'
import { RINK, locate } from '../square/layout.js'

/** A floor this much above the ground is a bridge, stairs or the rink. */
const RAISED = 0.12

const isWood = ({ surface }) => surface === 'wood'
const onLine = (line, width, x, z) => line.slice(1).some((b, i) => distanceToSegment(x, z, line[i], b) < width / 2)

/** Streets with cars are ploughed and shopping streets are swept. Snow stays on all other ground, also on the market. */
const isBare = (road) => !road.steps && !road.area && surfaceOf(road) !== SOFT && (road.ramp || swept(road) || (hasVehicles(road) && road.kind !== 'service'))

/** What the feet of the player are on: 'snow', 'paving' or 'wood'. `floor` is the height of the feet. */
export function underfoot(city, x, z, floor) {
  if (floor > city.terrain.ground(x, z) + RAISED) {
    const room = ROOMS.find((r) => r.holds(x, floor, z, city.terrain.ground))
    if (room) return room.flooring === 'boards' ? 'wood' : 'paving'
    const [u, v] = locate(x, z)
    if (Math.hypot(u - RINK.u, v - RINK.v) < RINK.ru + 4) return 'wood'
    const wooden = [...city.decks, ...city.stairs].some((d) => isWood(d) && inside(d.ring, x, z)) || city.roadLookup.at(x, z, 2).some((r) => r.bridge && isWood(r) && onLine(r.line, roadWidth(r) + 1, x, z))
    return wooden ? 'wood' : 'paving'
  }
  return city.roadLookup.at(x, z, 8).some((r) => (r.cleared ? inside(r.line, x, z) : isBare(r) && onLine(r.line, roadWidth(r) * 0.9, x, z))) ? 'paving' : 'snow'
}
