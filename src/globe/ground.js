import { withRoomFloors } from '../rooms/floors.js'
import { CIRCLE, GLASS, outBy } from './circle.js'

/** The snow is blown up against the glass over the last metres, and this high at the glass. */
export const [DRIFT, HIGH] = [26, 13]
/** The top of the ice above the level of the river. */
export const RISE = 0.05

const smooth = (t) => t * t * (3 - 2 * t)

/** How far the drift raises the ground at a place that is `out` metres from the middle. */
export function driftAt(x, z) {
  const t = (outBy(x, z) - (GLASS.radius - 8 - DRIFT)) / DRIFT
  if (t <= 0) return 0
  const a = Math.atan2(z - CIRCLE.z, x - CIRCLE.x)
  // The wind made the drift uneven.
  return smooth(Math.min(1, t)) * HIGH * (0.8 + 0.13 * Math.sin(a * 9 + 1) + 0.07 * Math.sin(a * 23))
}

/** The ground under the glass: the real ground, a snow drift at the rim, and a river that carries people. */
export function globeTerrain(terrain) {
  const { level } = terrain
  const raised = (own) => (x, z) => {
    const y = own(x, z)
    // The ice goes on to the glass, and a drift would dam the river.
    return y < level ? y : y + driftAt(x, z) * Math.min(1, (y - level) / 1.5)
  }
  const [bed, surface, land] = [raised(terrain.bed), raised(terrain.surface), raised(terrain.land)]
  const ground = (x, z) => Math.max(level, bed(x, z), terrain.ice(x, z))
  const isIce = (x, z) => bed(x, z) < level
  function walk(x, z, fromY) {
    const y = terrain.walk(x, z, fromY)
    const own = terrain.ground(x, z)
    if (y > own + 0.02) return y
    return isIce(x, z) ? level + RISE : ground(x, z)
  }
  return { ...terrain, bed, surface, land, ground, walk: withRoomFloors(walk, ground), water: () => false }
}
