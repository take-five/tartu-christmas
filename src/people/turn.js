/** Radians per second, and per second twice. A body starts and ends a turn softly. */
const [RATE, GAINS] = [3.2, 14]
/** The rate of a turn for each radian that is left. */
const EASE = 6
/** Somebody who turns on the spot faster than this makes steps, in radians per second, and each foot goes round this circle, in metres. */
const [STEPS, FEET] = [1, 0.2]

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v, most) => Math.max(-most, Math.min(most, v))

/** Turns a person towards a direction at a limited rate and returns what is left to turn. */
export function turn(person, heading, dt) {
  const error = wrap(heading - person.heading)
  if (!dt) return error
  const spin = person.spin ?? 0
  const goal = clamp(error * Math.min(EASE, 1 / dt), RATE)
  person.spin = spin + clamp(goal - spin, GAINS * dt)
  // The turn may not carry the person past the goal.
  if (person.spin * error > 0 && Math.abs(person.spin * dt) > Math.abs(error)) person.spin = error / dt
  person.heading = wrap(person.heading + person.spin * dt)
  return error
}

/** The way that the feet make while somebody turns on the spot, in metres. 0 for a small turn, which the hips do alone. */
export const stepsOf = ({ spin = 0 }, dt) => (Math.abs(spin) > STEPS ? Math.abs(spin) * FEET * dt : 0)
