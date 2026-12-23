import { distanceToSegment, inside, offset } from './polygon.js'

/** The ice lies a little above the level in the map. */
const ICE = 0.05
/** Land and bed have the same slope at the shore. Only then is the line between two grid points at the right place. */
const SLOPE = 0.25
/** Up to NEAR metres from the shore the slope sets the height. At FAR the ground has its measured height. */
const [NEAR, FAR] = [3, 7]
const DEEPEST = 0.7
/** The ice goes on below the bank, because the ground mesh meets it a little beside the shore. */
const UNDER = 1

/** Cuts the corners of a ring twice. The map has a point only every 5 to 10 m. */
export function rounded(ring) {
  for (let k = 0; k < 2; k++) ring = ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length]
    return [0.25, 0.75].map((t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
  })
  return ring
}

/** Frozen ponds. The grid of the ground is coarser than their shore, so its heights near the shore follow the distance to it. */
export class Ponds {
  constructor(water) {
    this.list = water.filter((w) => w.kind === 'pond').map(({ ring, holes = [], level }) => {
      const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
      return {
        shores: [ring, ...holes].map(rounded),
        ring: offset(ring, UNDER),
        height: level + ICE,
        box: [Math.min(...xs) - FAR, Math.max(...xs) + FAR, Math.min(...zs) - FAR, Math.max(...zs) + FAR],
      }
    })
  }

  /** Changes the heights of the grid, which are in centimetres. */
  level(grid, { x0, z0, step, nx, nz }) {
    for (const { shores, height, box } of this.list) {
      const [c0, c1] = [Math.max(0, Math.ceil((box[0] - x0) / step)), Math.min(nx - 1, Math.floor((box[1] - x0) / step))]
      const [r0, r1] = [Math.max(0, Math.ceil((box[2] - z0) / step)), Math.min(nz - 1, Math.floor((box[3] - z0) / step))]
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const d = toShore(shores, x0 + c * step, z0 + r * step)
        if (d >= FAR) continue
        const natural = Math.max(grid[r * nx + c] / 100, height + 0.15)
        const t = Math.max(0, (d - NEAR) / (FAR - NEAR))
        const y = d < 0 ? height - Math.min(DEEPEST, -d * SLOPE) : (height + d * SLOPE) * (1 - t) + natural * t
        grid[r * nx + c] = Math.round(y * 100)
      }
    }
  }

  /** Height of the ice, or -Infinity away from the ponds. */
  ice(x, z) {
    const pond = this.list.find(({ box, ring }) => x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3] && inside(ring, x, z))
    return pond ? pond.height : -Infinity
  }
}

/** Distance to the nearest shore, negative on the ice. The first ring is the pond and the others are islands. */
function toShore(shores, x, z) {
  let best = Infinity
  for (const ring of shores) for (let i = 0; i < ring.length; i++) best = Math.min(best, distanceToSegment(x, z, ring[i], ring[(i + 1) % ring.length]))
  const wet = inside(shores[0], x, z) && !shores.slice(1).some((ring) => inside(ring, x, z))
  return wet ? -best : best
}
