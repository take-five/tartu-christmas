import { offset } from '../../geo/polygon.js'

/** Outline of the upper storeys from the map. The corners go from the yard to the south tip, the bridge and Narva mnt. */
export const RING = [[163.84, -591.07], [179.24, -542.72], [192.25, -499.75], [185.22, -495.29], [121.3, -597.88], [219, -661.6], [213.94, -622.36]]
const [YARD, , , TIP, BRIDGE] = RING
/** Walls of the outline, by the corner that they start from. */
export const [RIVER, STREET, NARVA_MNT] = [3, 4, 5]

/** Scene heights. The roofs are from the laser scan. The other ones were measured in photos against them. */
export const Y = { soffit: -0.75, terrace: 9.15, roof: 12.8, top: 15.1 }
/** Lower and upper edge of the windows in each storey. */
export const WINDOWS = [[1.05, 3.35], [5.35, 7], [8.95, 10.6]]

/** Distance between the golden screen and the wall behind it. */
export const GAP = 0.75
export const INNER = offset(RING, -GAP)

const unit = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
}
const along = unit(BRIDGE, TIP)
const across = [along[1], -along[0]]
/** Place `u` metres from the corner at the bridge along the river front, and `v` metres behind it. */
export const atRiver = (u, v) => [BRIDGE[0] + along[0] * u + across[0] * v, BRIDGE[1] + along[1] * u + across[1] * v]
const alongYard = unit(YARD, RING[1])

/** The highest storey ends here, and a roof terrace behind the screen fills the south part. */
export const HIGH = [INNER[0], [INNER[0][0] + alongYard[0] * 32, INNER[0][1] + alongYard[1] * 32], [168.54, -558.27], [172.72, -549.08], [160.84, -541.73], [153.66, -553.41], atRiver(54.8, GAP), INNER[4], INNER[5], INNER[6]]

const foot = offset(RING, -0.9)
/** How far the walls of the ground floor stand back along the river, from the corner at the bridge. */
export const CAFE = { from: 27, to: 89, behind: 3 }
/** The ground floor ends here. Street photos show a path to the river beside it, below the storeys. */
const CORE_END = 92
/** Ground floor. The storeys above it hang over the café and the way below the south tip. */
export const GROUND = [
  foot[0], foot[1], atRiver(CORE_END, 15.1), atRiver(CORE_END, 9), atRiver(CAFE.to, 9), atRiver(CAFE.to, CAFE.behind),
  atRiver(CAFE.from, CAFE.behind), atRiver(CAFE.from, 0.9), foot[4], foot[5], foot[6],
]
export const COLUMNS = Array.from({ length: 11 }, (_, k) => atRiver(30 + k * 8.1, 1))

