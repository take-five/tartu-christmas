import { withRoomFloors } from '../rooms/floors.js'
import { outsideLandmarks } from './outsideLandmarks.js'
import { Town } from './Town.js'

const STEP_UP = 0.5
/** The ground of the centre goes over into the ground of the town inside this strip along the edge of the detailed map. */
const STRIP = 50

const smooth = (t) => t * t * (3 - 2 * t)

/** The ground of the centre and of the town as one surface. The centre keeps its own heights up to STRIP metres from its edge. */
export function joinTerrain(centre, town, decks = []) {
  const { x0, x1, z0, z1 } = centre.bounds
  /** 1 in the centre, 0 in the town. */
  const share = (x, z) => {
    const d = Math.min(x - x0, x1 - x, z - z0, z1 - z)
    return d >= STRIP ? 1 : d <= 0 ? 0 : smooth(d / STRIP)
  }
  const blend = (own) => (x, z) => {
    const s = share(x, z)
    if (s === 1) return own(x, z)
    const t = town.bed(x, z)
    return s === 0 ? t : t + (own(x, z) - t) * s
  }
  const [bed, surface, land] = [blend(centre.bed), blend(centre.surface), blend(centre.land)]
  const ground = (x, z) => Math.max(centre.level, bed(x, z), centre.ice(x, z))

  function walk(x, z, fromY) {
    const s = share(x, z)
    if (s === 1) return centre.walk(x, z, fromY)
    const floor = ground(x, z)
    const surfaces = [...(town.at(x, z)?.decksAt(x, z) ?? []), ...decks.filter((d) => d.covers(x, z)).map((d) => d.height(x, z))]
    if (s > 0) {
      const y = centre.walk(x, z, fromY)
      if (y > centre.ground(x, z) + 0.02) surfaces.push(y)
    }
    const best = Math.max(floor <= fromY + STEP_UP ? floor : -Infinity, ...surfaces.filter((y) => y <= fromY + STEP_UP))
    return best === -Infinity ? floor : best
  }

  function water(x, z) {
    if (share(x, z) === 1) return centre.water(x, z)
    const chunk = town.at(x, z)
    return chunk ? chunk.inRiver(x, z) && !chunk.decksAt(x, z).length : bed(x, z) < centre.level
  }

  return { ...centre, ground, bed, surface, land, walk: withRoomFloors(walk, ground), water }
}

const joinLookup = (centre, town, name) => {
  const near = (box) => [...centre.near(box), ...(town.at((box[0] + box[1]) / 2, (box[2] + box[3]) / 2)?.[name].near(box) ?? [])]
  return { near, at: (x, z, grow = 0) => near([x - grow, x + grow, z - grow, z + grow]) }
}

/** The centre with the town around it. It has everything of `centre`, and `town` for the parts that only the town has. */
export function joinTown(centre, index) {
  const outside = outsideLandmarks(centre)
  const town = new Town(index, outside)
  const terrain = joinTerrain(centre.terrain, town, outside.decks)
  outside.standOn(terrain)
  const whole = Object.create(centre)
  return Object.assign(whole, {
    town,
    area: town.area,
    centreArea: centre.area,
    terrain,
    buildingLookup: joinLookup(centre.buildingLookup, town, 'buildingLookup'),
    roadLookup: joinLookup(centre.roadLookup, town, 'roadLookup'),
  })
}
