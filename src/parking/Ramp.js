import { boxOf } from '../geo/Lookup.js'
import { distanceToSegment, inside } from '../geo/polygon.js'

export const WALL = 0.3
/**
 * The floor of the height model goes on below the wall for this distance. The walker looks half a metre
 * ahead, and a rise in front of the wall would stop a player who slides along it.
 */
const BELOW_WALL = 0.5

const lerp = (a, b, t) => a + (b - a) * t
const mix = (p, q, t) => p.map((v, i) => lerp(v, q[i], t))

/** Replaces each corner by two points, so that a bend of the map becomes a curve that a car can drive. */
const cutCorners = (points) => [points[0], ...points.slice(1, -1).flatMap((p, i) => [mix(p, points[i], 0.25), mix(p, points[i + 2], 0.25)]), points.at(-1)]

/** Leaves out the points on a straight side, because each side of a hole cuts the ground into more pieces. */
const corners = (ring) => ring.filter((p, i) => distanceToSegment(...p, ring.at(i - 1), ring[(i + 1) % ring.length]) > 0.005)

/** One ramp. `s` is the distance from the street along the middle, and `d` is positive on the right of a driver who goes down. */
export class Ramp {
  constructor({ points, half, tunnel, clear, reach, over = reach }) {
    Object.assign(this, { half, clear })
    this.points = cutCorners(cutCorners(points))
    const dirs = this.points.slice(1).map((q, i) => {
      const p = this.points[i]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1])
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]
    })
    let s = 0
    this.along = [0, ...dirs.map(([, , l]) => (s += l))]
    this.length = s
    /** Where the open part ends and the tunnel begins. */
    this.mouth = s - tunnel
    // Offsets are mitred, so both walls of a bend stay joined.
    this.across = this.points.map((_, i) => {
      const [a, b] = [dirs[i - 1] ?? dirs[0], dirs[i] ?? dirs.at(-1)]
      const k = 1 / (1 + a[0] * b[0] + a[1] * b[1])
      return [-(a[1] + b[1]) * k, (a[0] + b[0]) * k]
    })
    this.floorRing = this.ring(half + BELOW_WALL, half + BELOW_WALL)
    this.hole = corners(this.ring(half + WALL / 2, half + WALL / 2, 0, this.mouth))
    this.tunnel = this.ring(half + BELOW_WALL, half + BELOW_WALL, this.mouth, s)
    /** Where the ground is made level. */
    this.beside = [this.ring(...reach, 0, this.mouth), this.ring(...over, this.mouth, s)]
    this.box = boxOf(this.beside.flat(), 1)
  }

  /** Place and heights at a distance from the street. */
  at(s, d = 0) {
    const i = Math.max(0, Math.min(this.along.length - 2, this.along.findLastIndex((v) => v <= s)))
    const t = (s - this.along[i]) / (this.along[i + 1] - this.along[i])
    const [x, z, floor, left, right] = mix(this.points[i], this.points[i + 1], t)
    const [nx, nz] = mix(this.across[i], this.across[i + 1], t)
    return { x: x + nx * d, z: z + nz * d, floor, land: d < 0 ? left : right }
  }

  /** Distances of all corners between two places, with both ends. */
  stations(s0, s1) {
    return [s0, ...this.along.filter((s) => s > s0 + 0.01 && s < s1 - 0.01), s1]
  }

  ring(left, right, s0 = 0, s1 = this.length) {
    const side = (d) => this.stations(s0, s1).map((s) => this.at(s, d)).map(({ x, z }) => [x, z])
    return [...side(-left), ...side(right).reverse()]
  }

  /** The nearest place on the middle line: { s, d, floor, land }. */
  project(x, z) {
    let best = { away: Infinity }
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]]
      const l = this.along[i] - this.along[i - 1]
      const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      const t = Math.max(0, Math.min(l, (x - a[0]) * dx + (z - a[1]) * dz))
      const [ex, ez] = [x - a[0] - dx * t, z - a[1] - dz * t]
      const away = Math.hypot(ex, ez)
      if (away < best.away) best = { away, s: this.along[i - 1] + t, d: ez * dx - ex * dz < 0 ? -away : away }
    }
    const { floor, land } = this.at(best.s, best.d)
    return { s: best.s, d: best.d, floor, land }
  }

  inBox = (x, z) => x > this.box[0] && x < this.box[1] && z > this.box[2] && z < this.box[3]

  covers = (x, z) => this.inBox(x, z) && inside(this.floorRing, x, z)

  isBelowGround = (x, z) => this.inBox(x, z) && inside(this.tunnel, x, z)
}
