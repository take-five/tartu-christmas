/** Size of a 12 m low-floor city bus. Its own axes are x to the right, y up and z backwards, from the point on the ground between the axles. */
export const BUS = { width: 2.55, height: 3.25, wheelbase: 6, front: 2.7, rear: 3.3, floor: 0.36 }
export const FRONT = -BUS.wheelbase / 2 - BUS.front
export const REAR = BUS.wheelbase / 2 + BUS.rear
/** Middle of each double door along the bus, and half the width of the opening. All doors are on the right. */
export const DOORS = [-4.72, 0.35, 4.55]
export const HALF_DOOR = 0.62
/** The front door stops at the sign of a stop. This is its distance before the front axle. */
export const DOOR_AHEAD = -BUS.wheelbase / 2 - DOORS[0]
