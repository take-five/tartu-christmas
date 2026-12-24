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
