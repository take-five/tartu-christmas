/**
 * The movement of a bell after one pull. `beat` is the seconds between two strokes: the bell swings to one side and back to the other.
 * The clapper meets it for the first time after `first` seconds, and the wave starts then. `calms` tells how slowly the bell comes to rest.
 */
export function createSwing({ first, beat, calms, wide = 0.85 }) {
  // Strokes weaker than this are not heard.
  const least = 0.12
  return {
    first,
    /** The angle of the bell at a time after the pull, in radians. */
    swingAt(t) {
      if (t <= 0) return 0
      return wide * Math.min(1, t / first) * Math.exp(-Math.max(0, t - first) / calms) * Math.sin((Math.PI / 2) * (1 + (2 * (t - first)) / beat))
    },
    /** The strokes after one pull: [{ at, strength }], in seconds. Each is weaker than the one before. */
    strokes: Array.from({ length: 12 }, (_, k) => ({ at: first + k * beat, strength: Math.exp((-k * beat) / calms) })).filter(({ strength }) => strength > least),
  }
}

export const TOWN_BELL = createSwing({ first: 0.5, beat: 0.95, calms: 2.3 })
/** A heavy bell swings slowly and for a long time. */
export const GREAT_BELL_SWING = createSwing({ first: 0.9, beat: 1.55, calms: 5, wide: 0.6 })

/** How far the end of the rope is pulled down, from 0 to 1. It swings back a little too high. */
export function pullAt(t) {
  if (t <= 0) return 0
  return t < 0.3 ? Math.sin((t / 0.3) * Math.PI * 0.5) : Math.exp(-(t - 0.3) * 2.2) * Math.cos((t - 0.3) * 7)
}
