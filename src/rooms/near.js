import { closestOnSegment, inside } from '../geo/polygon.js'

/** Metres. */
const FAR = 0.8

/** An obstacle with a circle around it, because most places are far from most obstacles. */
export function round({ ring, x, z, r }) {
  if (!ring) return { x, z, r }
  const [cx, cz] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  return { ring, x: cx, z: cz, r: Math.max(...ring.map((p) => Math.hypot(p[0] - cx, p[1] - cz))) }
}

/** Metres from a place to the outline of an obstacle, below 0 inside. Beyond FAR it can be less than that. */
export function away({ ring, x: cx, z: cz, r }, x, z) {
  const d0 = Math.hypot(x - cx, z - cz) - r
  if (!ring || d0 > FAR) return d0
  const d = Math.min(...ring.map((a, i) => {
    const [px, pz] = closestOnSegment(x, z, a, ring[(i + 1) % ring.length])
    return Math.hypot(px - x, pz - z)
  }))
  return inside(ring, x, z) ? -d : d
}
