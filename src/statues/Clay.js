// A sculpture is a list of soft solids. Each one is a function that gives the distance to its surface.
// The shapes have no dependency on three.js, because a small worker of its own builds the detailed meshes.
import { IDENTITY, apply, compose, frame, rotate, rotation, unrotate } from './frames.js'

const { sqrt, abs, min, max, hypot, sin, atan2 } = Math
const TABLE = 48

/**
 * Collects solids. `k` is the width of the soft joint to what is already there. `op` is 'add' or 'cut'.
 * `grain(x, y, z)` moves the surface out by its value, in metres and in the coordinates of the solid.
 */
export class Clay {
  constructor(solids = [], place = IDENTITY) {
    Object.assign(this, { solids, place })
  }

  /** The same lump of clay with other coordinates. */
  within(origin, turns = [0, 0, 0], scale = 1) {
    return new Clay(this.solids, compose(this.place, frame(origin, rotation(...turns), scale)))
  }

  /** Coordinates whose y axis goes from `a` to `b`, and whose z axis is as near to `front` as possible. */
  along(a, b, front = [0, 0, 1]) {
    const y = unit(sub(b, a))
    const x = unit(cross(y, front))
    const z = cross(x, y)
    return new Clay(this.solids, compose(this.place, frame(a, [...x, ...y, ...z], 1)))
  }

  push(distance, centre, reach, { k = 0.02, op = 'add' } = {}) {
    const { scale } = this.place
    this.solids.push({ distance, k: k * scale, cut: op === 'cut', centre, reach })
    return this
  }

  ball(c, r, { turn = [0, 0, 0], grain, ...how } = {}) {
    const { scale } = this.place
    const [rx, ry, rz] = (Array.isArray(r) ? r : [r, r, r]).map((v) => v * scale)
    const o = apply(this.place, c)
    const [ox, oy, oz] = o
    const m = compose(this.place, frame([0, 0, 0], rotation(...turn), 1)).turn
    const round = rx === ry && ry === rz && !grain
    const solid = round
      ? (x, y, z) => hypot(x - ox, y - oy, z - oz) - rx
      : (x, y, z) => {
        const [dx, dy, dz] = [x - ox, y - oy, z - oz]
        const a = dx * m[0] + dy * m[1] + dz * m[2]
        const b = dx * m[3] + dy * m[4] + dz * m[5]
        const c2 = dx * m[6] + dy * m[7] + dz * m[8]
        const k0 = sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c2 / rz) ** 2)
        const k1 = sqrt((a / (rx * rx)) ** 2 + (b / (ry * ry)) ** 2 + (c2 / (rz * rz)) ** 2)
        const d = k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
        return grain ? d - grain(a / scale, b / scale, c2 / scale) * scale : d
      }
    return this.push(solid, o, max(rx, ry, rz), how)
  }

  /** Round bar from `a` to `b` with a radius at each end. */
  bar(a, ra, b, rb, { grain, ...how } = {}) {
    const { scale } = this.place
    const [p, q] = [apply(this.place, a), apply(this.place, b)]
    const [r1, r2] = [ra * scale, rb * scale]
    const [bx, by, bz] = sub(q, p)
    const l2 = bx * bx + by * by + bz * bz || 1e-9
    const length = sqrt(l2)
    const solid = (x, y, z) => {
      const [px, py, pz] = [x - p[0], y - p[1], z - p[2]]
      const t = min(1, max(0, (px * bx + py * by + pz * bz) / l2))
      const d = hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t)
      return grain ? d - grain((t * length) / scale, (px * by - py * bx) / (length * scale), (pz * by - py * bz) / (length * scale)) * scale : d
    }
    return this.push(solid, p.map((v, i) => (v + q[i]) / 2), length / 2 + max(r1, r2), how)
  }

  /** Bars through points [x, y, z, radius]. A wide joint between two of them would swell, because both have the same surface there. */
  path(points, { k = 0.02, ...how } = {}) {
    for (let i = 1; i < points.length; i++) this.bar(points[i - 1], points[i - 1][3], points[i], points[i][3], { ...how, k: i > 1 ? Math.min(k, 0.006) : k })
    return this
  }

  /** Flat strip of cloth from `a` to `b` with half the width `wide`. Its flat side looks to `front`. */
  strap(a, b, wide, thick, front, how) {
    const length = hypot(...sub(b, a))
    this.along(a, b, front).box([0, length / 2, 0], [wide, length / 2 + wide * 0.4, thick], { round: thick, k: 0.004, ...how })
    return this
  }

  box(c, half, { turn = [0, 0, 0], round = 0.01, grain, ...how } = {}) {
    const { scale } = this.place
    const o = apply(this.place, c)
    const m = compose(this.place, frame([0, 0, 0], rotation(...turn), 1)).turn
    const r = round * scale
    const [hx, hy, hz] = half.map((v) => max(0, v * scale - r))
    const solid = (x, y, z) => {
      const [a, b, c2] = unrotate(m, [x - o[0], y - o[1], z - o[2]])
      const [qx, qy, qz] = [abs(a) - hx, abs(b) - hy, abs(c2) - hz]
      const d = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r
      return grain ? d - grain(a / scale, b / scale, c2 / scale) * scale : d
    }
    return this.push(solid, o, hypot(hx, hy, hz) + r, how)
  }

  /**
   * Cloth or a body through ovals [x, y, z, rx, rz] from low to high. `folds` are { n, deep: [low, high], twist, phase },
   * where `deep` is a share of the radius at the lower and the upper end.
   */
  loft(rings, { folds, grain, round = 0.012, ...how } = {}) {
    const { scale } = this.place
    const [y0, y1] = [rings[0][1], rings.at(-1)[1]]
    const table = new Float64Array((TABLE + 1) * 5)
    for (let i = 0; i <= TABLE; i++) table.set(ringAt(rings, y0 + ((y1 - y0) * i) / TABLE), i * 5)
    for (let i = 0; i <= TABLE; i++) {
      const [lo, hi] = [max(0, i - 1), min(TABLE, i + 1)]
      const dy = ((y1 - y0) * (hi - lo)) / TABLE
      const steep = max(...[0, 1, 2, 3].map((n) => abs(table[hi * 5 + n] - table[lo * 5 + n]) / dy))
      table[i * 5 + 4] = 1 / sqrt(1 + steep * steep)
    }
    const o = apply(this.place, [0, 0, 0])
    const m = this.place.turn
    const solid = (wx, wy, wz) => {
      const [x, y, z] = unrotate(m, [(wx - o[0]) / scale, (wy - o[1]) / scale, (wz - o[2]) / scale])
      const at = min(TABLE - 1e-6, max(0, ((y - y0) / (y1 - y0)) * TABLE))
      const i = at | 0
      const t = at - i
      const mix = (n) => table[i * 5 + n] * (1 - t) + table[i * 5 + 5 + n] * t
      const [a, b] = [x - mix(0), z - mix(1)]
      let [rx, rz] = [mix(2), mix(3)]
      if (folds) {
        const angle = atan2(a, b)
        const { n = 7, deep, twist = 0, phase = 0 } = folds
        const w = sin(angle * n + phase + twist * y) + 0.6 * sin(angle * (n + 4) + phase * 2.7 - twist * 0.7 * y) + 0.35 * sin(angle * 3 + phase)
        const f = 1 + (deep[0] + (deep[1] - deep[0]) * (at / TABLE)) * w
        rx *= f
        rz *= f
      }
      const k0 = hypot(a / rx, b / rz)
      const k1 = hypot(a / (rx * rx), b / (rz * rz))
      let d = (k1 < 1e-9 ? -min(rx, rz) : (k0 * (k0 - 1)) / k1) * mix(4)
      if (grain) d -= grain(x, y, z)
      const end = max(y0 - y, y - y1)
      const [u, v] = [d + round, end + round]
      return (hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - round) * scale
    }
    const middle = [0, 1, 2].map((k) => rings.reduce((sum, r) => sum + r[k], 0) / rings.length)
    const reach = max(...rings.map((r) => hypot(r[0] - middle[0], r[1] - middle[1], r[2] - middle[2]) + max(r[3], r[4]) * 1.2))
    return this.push(solid, apply(this.place, middle), reach * scale, how)
  }

  /** Thin round plate, such as the brim of a hat. `high(angle)` is how far its rim is bent up, and angle 0 is the front. */
  brim(radius, thick, high, how) {
    const { origin: o, turn: m, scale } = this.place
    const solid = (wx, wy, wz) => {
      const [x, y, z] = unrotate(m, [wx - o[0], wy - o[1], wz - o[2]]).map((v) => v / scale)
      const r = hypot(x, z)
      const share = min(1, r / radius)
      const [u, v] = [r - radius, abs(y - high(atan2(x, z)) * share * share * share) - thick]
      return (hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0)) * 0.75 * scale - thick * 0.4 * scale
    }
    return this.push(solid, o, radius * 1.25 * scale, how)
  }

  /** A point of these coordinates in those of the whole sculpture. */
  point(p) {
    return apply(this.place, p)
  }

  direction(v) {
    return rotate(this.place.turn, v)
  }
}

/** Oval at a height, on a smooth curve through the given ones. */
function ringAt(rings, y) {
  let i = 0
  while (i < rings.length - 2 && y > rings[i + 1][1]) i++
  const [p0, p1, p2, p3] = [rings[max(0, i - 1)], rings[i], rings[i + 1], rings[min(rings.length - 1, i + 2)]]
  const h = p2[1] - p1[1] || 1e-9
  const t = min(1, max(0, (y - p1[1]) / h))
  return [0, 2, 3, 4].map((n) => {
    const slope = (a, b, c) => {
      const [u, v] = [(b[n] - a[n]) / (b[1] - a[1] || 1e9), (c[n] - b[n]) / (c[1] - b[1] || 1e9)]
      // No slope at a widest or narrowest place keeps the curve inside its points.
      return u * v <= 0 ? 0 : (2 * u * v) / (u + v)
    }
    const [m1, m2] = [slope(p0, p1, p2) * h, slope(p1, p2, p3) * h]
    const [t2, t3] = [t * t, t * t * t]
    return p1[n] * (2 * t3 - 3 * t2 + 1) + m1 * (t3 - 2 * t2 + t) + p2[n] * (3 * t2 - 2 * t3) + m2 * (t3 - t2)
  })
}

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const unit = (v) => {
  const l = hypot(...v) || 1
  return v.map((c) => c / l)
}
