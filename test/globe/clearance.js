import { distanceToSegment, inside } from '../../src/geo/polygon.js'

/** Metres from a place to an obstacle in the form of player/Walker.js, below 0 inside it. */
export function gapTo({ ring, from, to, x, z, r }, px, pz) {
  if (from) return distanceToSegment(px, pz, from, to) - r
  if (!ring) return Math.hypot(px - x, pz - z) - r
  return (inside(ring, px, pz) ? -1 : 1) * Math.min(...ring.map((p, i) => distanceToSegment(px, pz, p, ring[(i + 1) % ring.length])))
}
