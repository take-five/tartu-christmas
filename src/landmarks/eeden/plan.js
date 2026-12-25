import { fromLeft } from '../parts/frames.js'
import { facing } from '../parts/windowWall.js'

/** Scene heights. The roofs are from the 3D building model, and photos show how far the walls rise above them. */
export const Y = { foot: -5.6, floor: -4.95, low: 1.25, main: 6.75, cinema: 10.75, high: 14.65, box: 10.4 }

// Corners of the walls, from the east to the north and the west, as a person outside meets them from left to right.
const [EAST, NOTCH, NOTCH_IN, NOTCH_END, TOWER, NORTH] = [[1704.1, 749.4], [1660.4, 722.3], [1656.1, 725.7], [1650.6, 728.7], [1649.1, 724], [1645.9, 718.2]]
const [NORTH_END, HIGH, SLOT, APOLLO, WEST] = [[1570.7, 715.7], [1563, 720.4], [1542.4, 733.2], [1538.6, 735.5], [1527.3, 742.5]]
const [CINEMA_END, RIVER, SOUTH, DOCK, SCREENS, BACK] = [[1553, 784.3], [1561.9, 798.9], [1596.1, 846.8], [1671.7, 801.7], [1687.5, 776.2], [1688.1, 775.2]]
/** Corner of the box with the screens, on the wall to the car park. */
const SCREEN_CORNER = [1677.7, 792.03]
// Corners between the parts of the building, where a higher part rises from a lower roof.
const [STEP_NORTH, STEP_SOUTH, HIGH_WEST, LOW_IN, LOW_BACK] = [[1579.8, 748.4], [1588.4, 763], [1559, 760.9], [1626.7, 738.1], [1668.6, 763.8]]

/** A wall for a viewer outside. `s` counts from its left end, and in `raw` from its right end, as `windowWall` needs it. */
export const wall = (left, right) => {
  const raw = facing(left, right, 0)
  return { ...fromLeft(raw), raw }
}
export const WALLS = {
  low: wall(EAST, NOTCH),
  notch: wall(NOTCH, NOTCH_IN),
  notchBack: wall(NOTCH_IN, NOTCH_END),
  notchSide: wall(NOTCH_END, TOWER),
  tower: wall(TOWER, NORTH),
  north: wall(NORTH, NORTH_END),
  corner: wall(NORTH_END, HIGH),
  high: wall(HIGH, SLOT),
  slot: wall(SLOT, APOLLO),
  apollo: wall(APOLLO, WEST),
  west: wall(WEST, RIVER),
  river: wall(RIVER, SOUTH),
  south: wall(SOUTH, DOCK),
  dock: wall(DOCK, SCREENS),
  end: wall(BACK, EAST),
  /** The high wall behind the low front. */
  coop: wall(LOW_BACK, LOW_IN),
}

/** The bay for deliveries below the west wall, behind columns. */
export const BAY = { from: 28.3, columnsTo: 49, to: 52.3, depth: 5, top: -0.9 }
const inBay = (s, d) => {
  const [x, , z] = WALLS.west.at(s, 0, d)
  return [x, z]
}

/** Outline at the ground, where the bay is open. */
export const BAY_CORNERS = [inBay(BAY.from, 0), inBay(BAY.from, -BAY.depth), inBay(BAY.to, -BAY.depth), inBay(BAY.to, 0)]
export const GROUND = [
  EAST, NOTCH, NOTCH_IN, NOTCH_END, TOWER, NORTH, NORTH_END, HIGH, SLOT, APOLLO, WEST, ...BAY_CORNERS, RIVER, SOUTH, DOCK, SCREENS, BACK,
]

/**
 * Parts of the building with a flat roof. `edges` tells for each wall from which height it is a plain dark wall.
 * The word 'front' stands for a wall that has its own module, and null for a wall inside a higher part.
 */
export const BLOCKS = [
  { ring: [EAST, NOTCH, NOTCH_IN, NOTCH_END, TOWER, LOW_IN, LOW_BACK, SCREENS, BACK], top: Y.low, edges: ['front', 'front', 'front', null, null, null, null, 'front', 'front'] },
  {
    ring: [TOWER, NORTH, NORTH_END, HIGH, STEP_NORTH, STEP_SOUTH, CINEMA_END, RIVER, SOUTH, DOCK, SCREENS, LOW_BACK, LOW_IN], top: Y.main,
    edges: ['front', 'front', 'front', null, null, null, 'front', Y.foot, Y.foot, Y.foot, 0.8, 0.8, 0.8],
  },
  { ring: [SLOT, APOLLO, WEST, CINEMA_END, STEP_SOUTH, STEP_NORTH, HIGH_WEST], top: Y.cinema, edges: [Y.main, Y.main, 'front', 6.3, 6.3, null, null] },
  { ring: [HIGH, SLOT, HIGH_WEST, STEP_NORTH], top: Y.high, edges: [Y.main, 10.3, 10.3, 6.3] },
  { ring: [[1666.9, 784.8], SCREEN_CORNER, SCREENS, [1676, 769.8]], top: Y.box, edges: [6.3, Y.main, 6.3, 6.3] },
  { ring: [[1565.1, 795.5], [1581, 785.9], [1574.5, 774.9], [1558.5, 784.5]], top: Y.box, edges: [6.3, 6.3, 6.3, 6.3], pale: true },
  { ring: [[1607.7, 730], [1597, 735.5], [1601.2, 744], [1612, 737.2]], top: Y.box, edges: [6.3, 6.3, 6.3, 6.3] },
]
export const SCREEN_WALLS = [wall(SCREEN_CORNER, SCREENS), wall(SCREENS, [1676, 769.8])]
export const ROOF_SIGN = wall([1607.7, 730], [1597, 735.5])
export const HIGH_WEST_WALL = wall(SLOT, HIGH_WEST)
export const SKYLIGHT = [[1602.6, 797.6], [1623.2, 810.6], [1628.2, 802.8], [1608.3, 791.3]]
/** Board with the name at the entrance of the car park. Its lit sides look along Kalda tee. */
export const PYLON = { at: [1619, 677], along: [0.82, 0.57], depth: 1.1, half: 1.5, height: 15 }
