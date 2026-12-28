import { place } from '../../square/layout.js'

// Named places on the paths, as [x, z].
export const JAANI = [-185, -285]
export const RUUTLI_NORTH = [-98, -312]
export const RUUTLI = [-33, -106]
export const RUUTLI_SOUTH = [-7, -28]
export const UNIVERSITY = [-128, -155]
export const MUNGA = [-143, -204]
export const LOSSI = [-91, -16]
export const BEHIND_TOWN_HALL = [-44, 42]
export const POE = [3, 117]
export const KUUNI_NORTH = [22, 22]
export const KUUNI = [108, 139]
export const KUUNI_SOUTH = [191, 235]
export const KAUBAMAJA = [262, 318]
export const RIVER = [139, -43]
export const KAARSILD_EAST = [224, -88]
export const RAATUSE = [246, -98]

/** The middle of the front of the town hall, where the wall meets the ground, and the direction out of the door. */
const [DOOR, OUT] = [[-33.13, 7.54], Math.atan2(0.9104, -0.4137)]
/** Metres from the wall to the ground before the steps. */
const AWAY = 3.75
/** People who make music at the town hall stand on the steps behind this place. */
export const TOWN_HALL_STEPS = { at: [DOOR[0] + Math.sin(OUT) * AWAY, DOOR[1] + Math.cos(OUT) * AWAY], heading: OUT }

const overSquare = (points, room) => ({ line: points.map(([u, v]) => place(u, v)), room })

/** From Rüütli to Küüni, between the rink and the market. */
export const RUUTLI_TO_KUUNI = overSquare([[1.5, -18.5], [7, -15], [13.6, -11.2], [14.8, -5], [14.4, 5], [13, 13], [10.6, 20]], 1.4)
/** From Rüütli to the river, along the north side of the market. */
export const RUUTLI_TO_RIVER = overSquare([[1.5, -18.5], [7, -12.4], [40, -9.4], [52, -6.9], [63, -7.1], [76, -8.2], [100, -8.6], [131, -6]], 1)
export const TREE_TO_RUUTLI = overSquare([[62, -6.3], [52, -5.4], [30, -8], [16, -10.2], [7, -14.6], [1.5, -18.5]], 1.8)
export const TREE_TO_KUUNI = overSquare([[62, -6.1], [52, -5.2], [30, -7.6], [17, -9.2], [14.8, -5], [14.4, 5], [13, 13], [10.6, 20]], 1.8)

/** The whole of Rüütli from north to south. Two things stand in the middle of the street near number 14, and the path of the map ends there. */
export const DOWN_RUUTLI = [
  { through: [RUUTLI_NORTH, [-77.1, -248.5]] },
  { line: [[-77.1, -248.5], [-77.2, -243.4], [-74.4, -235.4], [-71.2, -231.5]], room: 0.6 },
  { through: [[-71, -231], RUUTLI_SOUTH] },
]
