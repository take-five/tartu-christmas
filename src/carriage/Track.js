import { SIZE } from './size.js'

/** Metres between two points of the table. */
const STEP = 0.25
/** Rounds after which the wheels run in the same tracks on each round. */
const ROUNDS = 2

const unit = ([ax, az], [bx, bz]) => {
  const size = Math.hypot(bx - ax, bz - az)
  return [(bx - ax) / size, (bz - az) / size]
}

/** Dense points of a closed line with round corners [x, z, radius]. */
function rounded(corners) {
  const n = corners.length
  return corners.flatMap(([x, z, radius], i) => {
    const [d, e] = [unit(corners[(i + n - 1) % n], [x, z]), unit([x, z], corners[(i + 1) % n])]
    const turn = Math.atan2(d[0] * e[1] - d[1] * e[0], d[0] * e[0] + d[1] * e[1])
    const cut = radius * Math.tan(Math.abs(turn) / 2)
    const [sx, sz] = [x - d[0] * cut, z - d[1] * cut]
    const side = Math.sign(turn)
    const count = Math.max(2, Math.ceil((Math.abs(turn) * radius) / 0.1))
    return Array.from({ length: count + 1 }, (_, k) => {
      const a = (Math.abs(turn) * k) / count
      const [ahead, aside] = [Math.sin(a) * radius, (1 - Math.cos(a)) * radius * side]
      return [sx + d[0] * ahead - d[1] * aside, sz + d[1] * ahead + d[0] * aside]
    })
  })
}

/** Points on a closed line at equal distances of about STEP. */
function evenly(line) {
  const ring = [...line, line[0]]
  const along = [0]
  for (let i = 1; i < ring.length; i++) along.push(along[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]))
  const length = along.at(-1)
  const count = Math.round(length / STEP)
  let i = 1
  const points = Array.from({ length: count }, (_, k) => {
    const s = (k * length) / count
    while (along[i] < s) i++
    const t = (s - along[i - 1]) / (along[i] - along[i - 1] || 1)
    return [0, 1].map((c) => ring[i - 1][c] + (ring[i][c] - ring[i - 1][c]) * t)
  })
  return { points, length, step: length / count }
}

/** A wheel axle that is pulled at a distance behind points. Its wheels roll and do not slide sideways. */
function pulled(points, behind) {
  const n = points.length
  const [first, second] = points
  const [dx, dz] = unit(first, second)
  let [x, z] = [first[0] - dx * behind, first[1] - dz * behind]
  const out = []
  for (let i = 0; i < n * ROUNDS; i++) {
    const [px, pz] = points[i % n]
    const size = Math.hypot(px - x, pz - z)
    ;[x, z] = [px - ((px - x) / size) * behind, pz - ((pz - z) / size) * behind]
    out[i % n] = [x, z]
  }
  return out
}

/** The closed way of the carriage. All places follow from `s`, the distance of the fore feet along it. */
export class Track {
  constructor(corners) {
    const { points, length, step } = evenly(rounded(corners))
    Object.assign(this, { length, step, feet: points })
    this.front = pulled(points, SIZE.shafts)
    this.rear = pulled(this.front, SIZE.wheelbase)
  }

  #at(points, s) {
    const n = points.length
    const f = ((((s / this.step) % n) + n) % n)
    const i = Math.floor(f)
    const [[ax, az], [bx, bz]] = [points[i % n], points[(i + 1) % n]]
    return [ax + (bx - ax) * (f - i), az + (bz - az) * (f - i)]
  }

  /** The place between the fore feet of the horse. */
  pointAt = (s) => this.#at(this.feet, s)

  /** The middle of the front axle, for the same `s`. */
  axleAt = (s) => this.#at(this.front, s)

  /**
   * Where everything is: { horse, coach }, both { x, z, dx, dz }. The place of the horse is between its fore feet, and it stands in line
   * with the shafts and the front axle. The place of the coach is between its axles. `steer` is the turn of the front axle, positive to the right.
   */
  at(s) {
    const [feet, front, rear] = [this.feet, this.front, this.rear].map((points) => this.#at(points, s))
    const [d, e] = [unit(front, feet), unit(rear, front)]
    return {
      horse: { x: feet[0], z: feet[1], dx: d[0], dz: d[1] },
      axle: { x: front[0], z: front[1], dx: d[0], dz: d[1] },
      coach: { x: (front[0] + rear[0]) / 2, z: (front[1] + rear[1]) / 2, dx: e[0], dz: e[1] },
      steer: Math.atan2(e[0] * d[1] - e[1] * d[0], e[0] * d[0] + e[1] * d[1]),
    }
  }

  /** The distance along the way that is nearest to a place. */
  nearest(x, z) {
    let best = [Infinity, 0]
    this.feet.forEach(([px, pz], i) => {
      const away = Math.hypot(px - x, pz - z)
      if (away < best[0]) best = [away, i]
    })
    return best[1] * this.step
  }

  /** The radius of the bend at a place, for the speed. */
  radius(s) {
    const [a, b, c] = [-1.5, 0, 1.5].map((d) => this.pointAt(s + d))
    const [p, q] = [unit(a, b), unit(b, c)]
    return 1.5 / Math.max(1e-6, Math.abs(Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1])))
  }
}
