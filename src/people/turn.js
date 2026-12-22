const RATE = 3.2

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/** Turns a person towards a direction at a limited rate and returns what is left to turn. */
export function turn(person, heading, dt) {
  const error = wrap(heading - person.heading)
  person.heading = wrap(person.heading + Math.max(-RATE * dt, Math.min(RATE * dt, error)))
  return error
}
