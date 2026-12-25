import { turn } from '../people/turn.js'

/** People turn faster at a corner of the aisle than on a street, because the soft start of a turn makes the corner wide and the aisle is narrow. */
const QUICK = 3
const REACHED = 0.08

/** Walks `body` { x, z, heading } towards a goal. Returns whether it is there. */
export function stepTo(body, goal, pace, dt) {
  const [dx, dz] = [goal.x - body.x, goal.z - body.z]
  const away = Math.hypot(dx, dz)
  if (away < REACHED) return true
  const error = turn(body, Math.atan2(dx, dz), dt * QUICK)
  const step = Math.min(away, pace * dt * Math.max(0, Math.cos(error)))
  body.x += (dx / away) * step
  body.z += (dz / away) * step
  return away - step < REACHED
}
