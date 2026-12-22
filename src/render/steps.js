// The longest step in seconds that people, cars and buses can take without jumps through each other.
const LONGEST = 0.05
// After a longer pause the world continues where it stopped. At 10 pictures per second a step is about 0.1 s.
const MOST = 0.15

/** Splits the time since the last picture into short steps, so that the world has the same speed at 10 pictures per second. */
export function stepsOf(seconds) {
  const dt = Math.min(MOST, seconds)
  const count = Math.max(1, Math.ceil(dt / LONGEST - 1e-6))
  return Array(count).fill(dt / count)
}
