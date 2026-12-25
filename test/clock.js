/** A clock on which each look takes `step` milliseconds. With the real one the result of a test depends on the speed of the computer. */
export function steadyClock(step = 0.5) {
  let now = 0
  return () => (now += step)
}
