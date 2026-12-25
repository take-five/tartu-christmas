import { inside } from '../../geo/polygon.js'

/** The lamps in the ceilings: metres from one to the next along the wall and into the house, and half of their size. */
export const LATTICE = { step: [2.4, 3], half: [0.3, 0.6] }
/** One light stands for this many lamps of the ceiling in a row into the house. */
const SHARE = 2

/** Lights below the ceiling of one floor, at the places of its lamps. `y` is the height of the floor. */
export function ceilingLamps(ring, holes, y, lamp) {
  const step = [LATTICE.step[0], LATTICE.step[1] * SHARE]
  const [low, high] = [Math.min, Math.max].map((most) => [0, 1].map((k) => most(...ring.map((p) => p[k]))))
  const out = []
  for (let u = (Math.floor(low[0] / step[0]) + 0.5) * step[0]; u < high[0]; u += step[0]) for (let v = (Math.floor(low[1] / step[1]) + 0.5) * step[1]; v < high[1]; v += step[1]) {
    if (inside(ring, u, v) && !holes.some(([u0, v0, u1, v1]) => u > u0 && u < u1 && v > v0 && v < v1)) out.push({ ...lamp, at: [u, v], y: y + lamp.y })
  }
  return out
}
