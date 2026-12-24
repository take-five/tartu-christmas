import { atDoor } from '../../landmarks/stJohnsDoorway.js'

/** Where the paths of the city come to the forecourt of the church, from the south and over the stairs from the north, as [x, z]. */
const [SOUTH, NORTH] = [[-165.4, -276.1], [-169, -283.1]]

/** From the forecourt over the steps, through the doorway, and to one side of the dark room. The walk ends behind its wall, where nobody sees it. */
const inside = (from, side) => [
  { line: [atDoor(-2.6, from * 2.6), atDoor(-2.1, from * 0.9), atDoor(-1, 0), atDoor(0, 0)], room: 1.5 },
  { line: [atDoor(0.2, 0), atDoor(2.95, 0), atDoor(3.45, side * 0.7), atDoor(3.5, side * 2), atDoor(3.5, side * 8)], room: 0.55 },
]
const way = (start, door, side) => [{ through: [start, door] }, ...inside(door === NORTH ? 1 : -1, side)]

/** The walks to the church: up Jaani street from the university, from Rüütli street, and down Jaani street from the north. `side` is where they go inside. */
export const waysToChurch = (side) => [
  way([-143, -204], SOUTH, side),
  way([-104, -276], SOUTH, side),
  way([-200, -310], NORTH, side),
]
