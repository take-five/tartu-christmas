import { closestOnSegment } from '../geo/polygon.js'

/** The wall goes this far beyond both ends of a quay and sinks into the natural bank there. */
export const WING = 6
/** The promenade stays level for this distance beyond an end, or a grid cell across the end would slope. */
const LEVEL = 2.9

const lerp = (a, b, t) => a + (b - a) * t

/**
 * Distances along and across the edge of a quay. `s` is 0 at the first point of the line
 * and `d` is positive on the land.
 */
export class BankLine {
  constructor(line) {
    const beyond = (p, q) => {
      const k = WING / Math.hypot(p[0] - q[0], p[1] - q[1])
      return [p[0] + (p[0] - q[0]) * k, p[1] + (p[1] - q[1]) * k, p[2], p[3]]
    }
    this.points = [beyond(line[0], line[1]), ...line, beyond(line.at(-1), line.at(-2))]
    let s = -WING
    this.segments = this.points.slice(1).map((b, i) => {
      const a = this.points[i]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const dir = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
      const segment = { a, b, dir, land: [dir[1], -dir[0]], length, start: s }
      s += length
      return segment
    })
    this.length = s - WING
  }

  /** Values at the nearest point of the edge: { s, d, top, width, segment }. */
  project(x, z) {
    let best = { distance: Infinity }
    this.segments.forEach((segment, i) => {
      const [cx, cz] = closestOnSegment(x, z, segment.a, segment.b)
      const distance = Math.hypot(x - cx, z - cz)
      if (distance < best.distance) best = { distance, segment, i, cx, cz }
    })
    const { distance, segment, i, cx, cz } = best
    const along = Math.hypot(cx - segment.a[0], cz - segment.a[1])
    // At a corner both walls decide on which side a point is.
    const near = along < 1e-6 ? this.segments[i - 1] : segment.length - along < 1e-6 ? this.segments[i + 1] : null
    const [nx, nz] = [0, 1].map((k) => segment.land[k] + (near?.land[k] ?? 0))
    const t = along / segment.length
    return {
      s: segment.start + along,
      d: (x - cx) * nx + (z - cz) * nz < 0 ? -distance : distance,
      top: lerp(segment.a[2], segment.b[2], t),
      width: lerp(segment.a[3], segment.b[3], t),
      segment,
    }
  }

  /** The point at `s` along the edge and `d` metres on the land, with the direction to the land. */
  at(s, d = 0) {
    const segment = this.segments.find((g) => s <= g.start + g.length) ?? this.segments.at(-1)
    const along = s - segment.start
    const { a, dir, land } = segment
    return { x: a[0] + dir[0] * along + land[0] * d, z: a[1] + dir[1] * along + land[1] * d, top: lerp(segment.a[2], segment.b[2], along / segment.length), dir, land }
  }

  isBuilt = ({ s }) => s >= 0 && s <= this.length

  isLevel = ({ s }) => s >= -LEVEL && s <= this.length + LEVEL
}
