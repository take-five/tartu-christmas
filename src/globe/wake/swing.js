/** Seconds between two strokes: the bell swings to one side and back to the other. */
const BEAT = 0.95
/** The pull of the rope moves the bell, and the clapper meets it for the first time after this, in seconds. The wave starts then. */
export const FIRST = 0.5
/** The bell calms down in this many seconds, and strokes weaker than the last number are not heard. */
const CALMS = 2.3
const LEAST = 0.12
/** The first swing of the bell, in radians. */
const WIDE = 0.85

/** The angle of the bell at a time after the pull. */
export function swingAt(t) {
  if (t <= 0) return 0
  const wide = WIDE * Math.min(1, t / FIRST) * Math.exp(-Math.max(0, t - FIRST) / CALMS)
  return wide * Math.sin((Math.PI / 2) * (1 + (2 * (t - FIRST)) / BEAT))
}

/** The strokes of the bell after one pull: [{ at, strength }], in seconds. Each is weaker than the one before. */
export const STROKES = Array.from({ length: 12 }, (_, k) => ({ at: FIRST + k * BEAT, strength: Math.exp((-k * BEAT) / CALMS) })).filter(({ strength }) => strength > LEAST)

/** How far the end of the rope is pulled down, from 0 to 1. It swings back a little too high. */
export function pullAt(t) {
  if (t <= 0) return 0
  return t < 0.3 ? Math.sin((t / 0.3) * Math.PI * 0.5) : Math.exp(-(t - 0.3) * 2.2) * Math.cos((t - 0.3) * 7)
}
