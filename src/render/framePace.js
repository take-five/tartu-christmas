// A display does not call at exact times, so a picture may come this many milliseconds early.
const EARLY = 3
// Pictures per second.
const FULL = 60
const QUIET = 30
const UNWATCHED = 10
const SAVER = 40
const QUIET_AFTER = 5000

/**
 * Tells for each call of the display whether to draw at this rate, which may change between calls. Displays with
 * 120 Hz would double the work and the heat of the computer, and the walk looks almost the same at 60.
 */
export function createPace() {
  let last = -Infinity
  let lastRate = null
  return (now, rate) => {
    const step = 1000 / rate
    const due = last + step
    if (now < due - EARLY) return false
    // Pictures do not come faster to catch up, neither after a pause nor after a change of the rate.
    last = rate !== lastRate || now - due > step ? now : due
    lastRate = rate
    return true
  }
}

/**
 * Pictures per second for this moment. `lastInput` is a time in ms, `travels` is true in the air, on a bus and while the view turns by itself.
 * `most` is what the device can show.
 * A window without focus still moves slowly, because a frozen picture on a second screen looks broken.
 */
export function pictureRate({ now, lastInput, hasFocus, travels, saver, hertz, most = FULL }) {
  const isInUse = now - lastInput < QUIET_AFTER
  if (!hasFocus && !isInUse) return UNWATCHED
  const rate = Math.min(most, isInUse || travels ? FULL : QUIET)
  return saver ? Math.min(rate, evenRate(hertz, SAVER)) : rate
}

/** The highest rate up to `most` that shows each picture equally long on this display: 40 at 120 Hz, but 30 at 60 Hz. */
export const evenRate = (hertz, most) => hertz / Math.max(1, Math.ceil(hertz / most - 0.05))

/** Measures the refresh rate of the display from the times of its calls. A window can move to another display. */
export function createDisplayRate() {
  const gaps = []
  let last = null
  let hertz = 60
  return (now) => {
    if (last !== null) gaps.push(now - last)
    last = now
    if (gaps.length === 61) {
      // The middle value, because a slow picture makes one gap long.
      hertz = Math.round(1000 / gaps.sort((a, b) => a - b)[30])
      gaps.length = 0
    }
    return hertz
  }
}
