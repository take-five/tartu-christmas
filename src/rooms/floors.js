import { ROOMS } from './list.js'

const STEP_UP = 0.5

/** Adds the floors of the rooms to `walk(x, z, fromY)`, the highest surface that a person at height `fromY` can step on. */
export const withRoomFloors = (walk, ground) => (x, z, fromY) => {
  const y = walk(x, z, fromY)
  for (const room of ROOMS) if (room.covers(x, z)) {
    const floor = room.floorAt(ground)
    if (floor > y && floor <= fromY + STEP_UP) return floor
  }
  return y
}
