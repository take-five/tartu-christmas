import { axisFrame } from './masonry.js'

// The sizes of the open west door of Jaani kirik, for its model and for the visitors who go in. They walk through it and then to one side of the
// room behind it, where nobody outside can see them. Distances count from the front of the gable, outwards, and heights from the ground at the tower.

/** The doorway: its middle along the wall is the middle of the tower. `hole` is half of the hole in the wall behind the gable, up to `top`. */
export const DOOR = { width: 2, sill: 0.46, spring: 2.8, hole: 2.1, top: 5 }
/** The thick wall ends at the first number, the leaves of the door stand open up to the second one, and the back wall of the room is at the third one. */
export const [INSIDE, LEAVES, BACK] = [-1.5, -2.45, -4.4]
export const ROOM = { half: 3.3, top: 4.9 }
/** Steps outside: half of the width of the lowest one, then the height of each one and how far it comes out. */
export const STAIR = 2.3
export const STEPS = [[0.153, 0.68], [0.306, 0.38], [DOOR.sill, 0.08]]

/** The axis of the church: its start, its direction, the middle of the door beside it, and how far the gable stands out from the tower. */
export const AXIS = { origin: [-165.4, -282.2], way: [0.97, -0.242], middle: -2.45, gable: 0.5 }
/** Somebody in the room who is this far beside the middle of the doorway can not be seen from outside. */
const UNSEEN = 2.35
/** The walks end behind the side walls of the room, up to this far beside the doorway. */
const BEHIND = ROOM.half + 6
const frame = axisFrame(AXIS.origin, AXIS.way, 0)

/** A place [x, z] near the door: metres in through the doorway, and to the left of somebody who goes in. */
export function atDoor(into, left = 0) {
  const [x, , z] = frame.at(into - AXIS.gable, 0, AXIS.middle + left)
  return [x, z]
}

/** The other way round: how far a place is through the doorway, and to its left. */
export function fromDoor(x, z) {
  const [dx, dz] = [x - AXIS.origin[0], z - AXIS.origin[1]]
  return { into: dx * frame.r[0] + dz * frame.r[1] + AXIS.gable, left: dx * frame.n[0] + dz * frame.n[1] - AXIS.middle }
}

/** The outline of the steps outside, which people who pass the church walk around. It is smaller than the lowest step, or it would close the path. */
export const stepsRing = () => {
  const out = -STEPS[0][1] + 0.12
  return [atDoor(out, -STAIR), atDoor(0.2, -STAIR), atDoor(0.2, STAIR), atDoor(out, STAIR)]
}

/** The height of the steps or of the floor inside, above the ground at the tower. Null at all other places. */
export function floorAtDoor(x, z) {
  const { into, left } = fromDoor(x, z)
  const half = into < 0 ? 1.95 : into < -INSIDE ? DOOR.hole : BEHIND
  if (into < -STEPS[0][1] || Math.abs(left) > half || into > 8) return null
  return STEPS.findLast(([, out]) => into > -out)[0]
}

export function isInside(x, z) {
  const { into, left } = fromDoor(x, z)
  return into > -INSIDE && into < -BACK && Math.abs(left) > UNSEEN && Math.abs(left) < BEHIND
}
