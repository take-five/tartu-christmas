/** Metres between two points of a line. */
export const STEP = 1
/** Comfortable braking and sideways push, in m/s². */
export const [BRAKE, SIDEWAYS] = [1.9, 2.1]

/** Mean over a window to both sides. The ends keep their values. */
function ease(values, reach) {
  const n = values.length
  return values.map((_, i) => {
    const r = Math.min(reach, i, n - 1 - i)
    let sum = 0
    for (let k = i - r; k <= i + r; k++) sum += values[k]
    return sum / (2 * r + 1)
  })
}

/** Points at equal distances along a list of points. The last point is kept. */
export function evenly(points) {
  const out = [points[0]]
  let left = STEP
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]]
    const size = Math.hypot(bx - ax, bz - az)
    let s = left
    for (; s < size; s += STEP) out.push([ax + ((bx - ax) * s) / size, az + ((bz - az) * s) / size])
    left = s - size
  }
  const [last, end] = [out.at(-1), points.at(-1)]
  if (out.length > 1 && Math.hypot(last[0] - end[0], last[1] - end[1]) < STEP / 2) out.pop()
  return [...out, end]
}

/** Moves a line to its right side, and rounds its corners. */
export function toRight(points, offset, reach = 3) {
  const n = points.length
  const moved = points.map(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(n - 1, i + 1)]]
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [x - ((b[1] - a[1]) / size) * offset, z + ((b[0] - a[0]) / size) * offset]
  })
  const [x, z] = [0, 1].map((k) => ease(moved.map((p) => p[k]), reach))
  return x.map((v, i) => [v, z[i]])
}

/** The way of the front axle of a vehicle, with the highest speed at each point. */
export class Line {
  constructor(points, limit) {
    const n = points.length
    this.x = Float32Array.from(points, (p) => p[0])
    this.z = Float32Array.from(points, (p) => p[1])
    this.at = new Float32Array(n)
    for (let i = 1; i < n; i++) this.at[i] = this.at[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1])
    this.length = this.at[n - 1]
    this.speed = Float32Array.from(points, (_, i) => {
      const r = Math.min(3, i, n - 1 - i)
      if (!r) return limit
      const turn = Math.hypot(this.x[i - r] + this.x[i + r] - 2 * this.x[i], this.z[i - r] + this.z[i + r] - 2 * this.z[i]) / (r * STEP) ** 2
      return Math.min(limit, Math.sqrt(SIDEWAYS / Math.max(turn, 1e-4)))
    })
    for (let i = n - 2; i >= 0; i--) this.speed[i] = Math.min(this.speed[i], Math.sqrt(this.speed[i + 1] ** 2 + 2 * BRAKE * (this.at[i + 1] - this.at[i])))
  }

  /** The index before a distance along the line. Points are nearly one step apart, so the first guess is close. */
  #index(s) {
    const { at } = this
    const last = at.length - 2
    let i = Math.max(0, Math.min(last, Math.floor(s / STEP)))
    while (i > 0 && at[i] > s) i--
    while (i < last && at[i + 1] <= s) i++
    return i
  }

  /** Writes the point at a distance to `out`. Beyond the ends the line goes on straight. */
  pointAt(s, out = [0, 0]) {
    const i = this.#index(s)
    const t = (s - this.at[i]) / (this.at[i + 1] - this.at[i] || 1)
    out[0] = this.x[i] + (this.x[i + 1] - this.x[i]) * t
    out[1] = this.z[i] + (this.z[i + 1] - this.z[i]) * t
    return out
  }

  speedAt(s) {
    const i = this.#index(s)
    const t = Math.max(0, Math.min(1, (s - this.at[i]) / (this.at[i + 1] - this.at[i] || 1)))
    return this.speed[i] + (this.speed[i + 1] - this.speed[i]) * t
  }

  /** Direction at one of the ends: `end` 0 is the start. */
  direction(end) {
    const n = this.x.length
    const [a, b] = end ? [Math.max(0, n - 3), n - 1] : [0, Math.min(2, n - 1)]
    const size = Math.hypot(this.x[b] - this.x[a], this.z[b] - this.z[a]) || 1
    return [(this.x[b] - this.x[a]) / size, (this.z[b] - this.z[a]) / size]
  }
}
