/**
 * The seconds that somebody or something has to move now, or null when it can wait. With `rare` it moves once in that many
 * seconds and then makes up for the time before. This is for those whom the player does not see.
 */
export function due(mover, dt, rare = 0) {
  const time = (mover.owed ?? 0) + dt
  const waits = time < rare
  mover.owed = waits ? time : 0
  return waits ? null : time
}

/** A person is less than 40 pixels high from this distance on, in metres. */
const SMALL = 30

/** How rarely a person moves: with `rare` out of sight, and about three times as often far away. */
export const restOf = ({ level, reach }, rare) => (level === -1 ? rare : level === 2 && reach > SMALL ? rare / 3.2 : 0)
