const part = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)))

/**
 * How a wave runs over a district. Times are seconds after the press. It starts at `start`, and at `end` it has gone `reach` metres.
 * With `grows` above 1 it is slow at first, so that the first lamps light up one by one. `wide` is the width of its front, and 1 is about 5 m.
 * All of it is over at `done`.
 */
export const createWave = ({ start, end, reach, grows, wide = 1, done }) => ({
  wide,
  done,
  /** Metres from the start of the wave to its front. */
  reachAt: (t) => reach * part(t, start, end) ** grows,
  /** Seconds after the press when the wave comes to a place at this distance from its start. */
  timeAt: (metres) => start + (end - start) * (metres / reach) ** (1 / grows),
})

/** How the tree lights up after the wave, from its foot to its top, and at last its star. */
export const createClimb = ({ start, end, star }) => ({
  star,
  climbAt: (t) => part(t, start, end),
  /** Seconds after the press when a share of the tree is lit. */
  climbTimeAt: (share) => start + (end - start) * share,
  starAt: (t) => part(t, star - 0.15, star),
})
