import { rng } from '../random.js'
import { carParkEast, carParkWest, roofLine } from './lounakeskus/carPark.js'
import { deckFloor, eastSide } from './lounakeskus/eastSide.js'
import { LAMP } from './lounakeskus/looks.js'
import { lightsEast, lightsWest, northEast, northWest } from './lounakeskus/northFront.js'
import { EAST, WEST, at } from './lounakeskus/plan.js'
import { EAST_RING, WEST_RING, arch, hotelSigns, shell } from './lounakeskus/shell.js'
import { clearedSnow } from './lounakeskus/snow.js'
import { square } from './lounakeskus/square.js'
import { westSide } from './lounakeskus/westFront.js'

// Lõunakeskus, the shopping centre at the ring road, with its car park, the market before the doors and the hotel.
// It is 390 m long. The two parts are the two houses of the map, because tiles near the player get their detail one by one.
export const ids = [734876, 712317]
const [WEST_ID, EAST_ID] = ids

/** The kiosks, the trolley shelters, the car park deck in the south, and the two roads on it. */
export const replaces = [8949342, 8949340, 1315697892, 1315697899, 490998751, 490998752, 490998755, 766559716, 1148835130]

/** Below this height nothing is an obstacle. Without it, obstacles of a landmark with a deck count only on the deck. */
const DEEP = -100

export const deck = ({ id }) => (id === EAST_ID ? deckFloor() : null)

const box = (s0, s1, d0, d1) => [[s0, d0], [s0, d1], [s1, d1], [s1, d0]].map((p) => at(...p))
/** The square, the south deck, and the tree of the map in front of the main entrance. */
export const keepOut = ({ id }) => (id === EAST_ID ? [box(101, 152, -6, 37), box(146, 270, -188, -148)] : [box(-20, 0, -96, 2)])

/** Paving that is swept each day, and asphalt under a roof, where no snow falls. The map has no areas there. */
const BARE = [
  ['paving_stones', 101, 153, -5, 38], ['paving_stones', 18, 101, -4, 2.5], ['paving_stones', 153, 264, -9, -2.5], ['paving_stones', -92, -26, -118, -100],
  ['asphalt', -17.8, 0, -94, 0], ['asphalt', 148, 252, -186, -148],
].map(([surface, ...edges]) => ({ kind: 'pedestrian', surface, area: true, cleared: true, line: box(...edges) }))
export const roads = (list) => (list.includes(BARE[0]) ? list : [...list, ...BARE])

export function build(ctx, site) {
  const { ground, far } = site
  const c = {
    ctx, ground, near: !far, random: rng(site.id),
    solid: (collider) => ctx.colliders.push({ y0: DEEP, ...collider }),
    /** Light `high` metres above the ground. */
    light: (s, d, high, power, reach, colour = LAMP) => {
      const [x, z] = at(s, d)
      ctx.field.add(x, ground(x, z) + high, z, colour, power, reach)
    },
  }
  if (site.id === WEST_ID) {
    shell(c, WEST, WEST_RING)
    arch(c)
    northWest(c)
    westSide(c)
    lightsWest(c)
    carParkWest(c)
    clearedSnow(c, 'west')
    roofLine(c, [[-0.1, -96, 42.75], [-0.1, 0.1, 42.75], [18.1, 0.1, 42.75], [18.1, -3.8, 42.75], [113, -3.8, 42.75]])
    roofLine(c, [[-92.1, -117.9, 41.65], [-26.1, -117.9, 41.65]])
    roofLine(c, [[-26.1, -117.9, 45.95], [-26.1, -95.9, 45.95], [0, -95.9, 45.95]])
  } else {
    shell(c, EAST, EAST_RING)
    hotelSigns(c)
    northEast(c)
    eastSide(c)
    lightsEast(c)
    square(c)
    carParkEast(c)
    clearedSnow(c, 'east')
    roofLine(c, [[113.2, -3.85, 42.95], [132.1, -3.85, 42.95]])
    roofLine(c, [[132.2, -5.95, 41.95], [245.6, -5.95, 41.95], [245.6, -5.95, 42.95], [264.4, -5.95, 42.95]])
    roofLine(c, [[264, -18.9, 45.35], [285.5, -18.9, 45.35]])
  }
}
