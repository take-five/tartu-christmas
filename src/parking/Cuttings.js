import { boxOf } from '../geo/Lookup.js'
import { clipHalfPlane, distanceToSegment, edge, inside } from '../geo/polygon.js'
import { Ramp } from './Ramp.js'

/** All ramps below the ground, and the rooms that lie lower than the street, with quick access by place. */
export class Cuttings {
  constructor(entrances, cellars = []) {
    this.ramps = entrances.map((e) => e.ramp ?? new Ramp(e))
    /** Outlines without ground. */
    this.holes = [...this.ramps, ...cellars.map((hole) => ({ hole, box: boxOf(hole) }))]
  }

  /** Makes the ground beside the walls level. The ground model has slopes there, because it is too coarse for a wall. */
  level(grid, { x0, z0, step, nx, nz }) {
    for (const ramp of this.ramps) {
      const [a, b, c, d] = ramp.box
      for (let k = Math.max(0, Math.ceil((c - z0) / step)); k <= Math.min(nz - 1, (d - z0) / step); k++) {
        for (let i = Math.max(0, Math.ceil((a - x0) / step)); i <= Math.min(nx - 1, (b - x0) / step); i++) {
          const [x, z] = [x0 + i * step, z0 + k * step]
          if (ramp.beside.some((ring) => inside(ring, x, z))) grid[k * nx + i] = Math.round(ramp.project(x, z).land * 100)
        }
      }
    }
  }

  /** The floor of a ramp or a tunnel, or null. */
  floor(x, z) {
    for (const ramp of this.ramps) if (ramp.covers(x, z)) return ramp.project(x, z).floor
    return null
  }

  /** True within `reach` of a hole. */
  near(x, z, reach) {
    return this.holes.some(({ hole, box }) => x > box[0] - reach && x < box[1] + reach && z > box[2] - reach && z < box[3] + reach
      && (inside(hole, x, z) || hole.some((p, i) => distanceToSegment(x, z, p, hole[(i + 1) % hole.length]) < reach)))
  }

  /** Splits a small polygon at the edges of the holes and leaves out the parts inside. */
  cut(polygon) {
    const [x, z] = middle(polygon)
    const size = Math.max(...polygon.map((p) => Math.hypot(p[0] - x, p[1] - z)))
    let pieces = [polygon]
    for (const { hole } of this.holes) {
      hole.forEach((p, i) => {
        if (distanceToSegment(x, z, p, hole[(i + 1) % hole.length]) > size) return
        const { normal: n } = edge(hole, i)
        const c = n[0] * p[0] + n[1] * p[1]
        pieces = pieces.flatMap((piece) => [clipHalfPlane(piece, ...n, c), clipHalfPlane(piece, -n[0], -n[1], -c)]).filter((piece) => piece.length)
      })
      pieces = pieces.filter((piece) => !inside(hole, ...middle(piece)))
    }
    return pieces
  }
}

const middle = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)
