import { ROOMS } from './list.js'

const STEP_UP = 0.5

/**
 * Adds the floors of the rooms to `walk(x, z, fromY)`, the highest surface that a person at height `fromY` can step on.
 * A room that lies lower than the street has no ground of the town in it.
 */
export const withRoomFloors = (walk, ground) => (x, z, fromY) => {
  const y = walk(x, z, fromY)
  for (const room of ROOMS) if (room.covers(x, z)) {
    const floor = room.floorAt(ground)
    const reached = room.heightsAt(x, z).map((up) => floor + up).filter((h) => (room.isSunk || h > y) && h <= fromY + STEP_UP)
    if (reached.length) return Math.max(...reached)
  }
  return y
}
