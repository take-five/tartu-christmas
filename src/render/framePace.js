// A display does not call at exact times, so a picture may come this many milliseconds early.
const EARLY = 3

/**
 * Tells for each call of the display whether to draw. Displays with 120 Hz would double the work
 * and the heat of the computer, and the walk looks almost the same at 60.
 */
export function createPace(rate) {
  const step = 1000 / rate
  let due = -Infinity
  return (now) => {
    if (now < due - EARLY) return false
    due = now - due > step ? now + step : due + step
    return true
  }
}
