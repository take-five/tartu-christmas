import { wallFrame } from '../../geo/MeshBuilder.js'
import { leftToRight } from '../parts/frames.js'

// Outlines and heights are from the 3D building model. Corners go from left to right for a person outside.
/** Numbers of the houses that this landmark replaces. */
export const [TOWER, GATE, MALT, BREWHOUSE, BOX] = [5693323, 7153405, 6979203, 714603, 6979318]

/** Below the lowest ground at each part. */
export const FOOT = { tower: 15.2, gate: 16.2, malt: 14.4, brewhouse: 4.6, box: 1.6 }

/** The house of yellow brick from Soviet times beside the malt tower. */
export const YELLOW_HOUSE = [[-890.5, -603.5], [-879.3, -615.9], [-895.7, -630.9], [-907.1, -618.6]]
/** The red house of seven storeys behind it. */
export const RED_HOUSE = [[-895.7, -630.9], [-904.6, -639.7], [-911.8, -631.7], [-907.1, -618.6]]
export const ROUND = { at: [-908.6, -626.3], r: 5.95 }
export const TOWER_Y = { yellow: 36.55, red: 37.75, cornice: 39.6, parapet: 40.5, gap: 41.7, top: 42.6, stack: 49.3, flag: 57.6 }

/** The house at the gate, with the shop of the museum. Its canopy stands `OUT` metres in front of the wall. */
export const GATE_HOUSE = [[-887.2, -570.1], [-881.3, -577], [-900.8, -593.9], [-906.7, -586.9]]
export const GATE_WALLS = GATE_HOUSE.map((p, i) => leftToRight(p, GATE_HOUSE[(i + 1) % 4]))
export const GATE_Y = { floor: 18.1, canopy: 21.2, roof: 23 }
export const OUT = 4

/** Places in front of the gate house: `s` along its front and `d` towards the visitors. */
export const spot = (s, d) => {
  const [x, , z] = GATE_WALLS[0].at(s, 0, d)
  return [x, z]
}

/** The walls of a round body look away from its middle only in a frame of this direction. */
export const axis = (at) => wallFrame(at, [1, 0], [0, -1])
export const AXIS = axis(ROUND.at)
