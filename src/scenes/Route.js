import { KERB, pointOn, roomAt } from '../people/network.js'

const STEP = 0.5
/** People like to walk a little to the right of the middle of a path, in metres. */
const ASIDE = 0.6
/** Half of the width of two people who walk beside cars, in metres. */
const PAIR = 0.45
/** The line comes nearer to the middle of the path by at most this much in one step, in metres. */
const SLOPE = 0.12
/** How often corners are smoothed. This number makes them about 2 m wide. */
const ROUNDING = 5
/** Points after which a line can cross itself at a corner. */
const LOOP = 24

/** A line for a whole walk, with the free room on both sides and the streets that it crosses. */
export class Route {
  points = []
  /** { from, to, crossing } along the route, in its order. */
  crossings = []

  constructor({ walk }) {
    this.walk = walk
  }

  get length() {
    return Math.max(0, (this.points.length - 1) * STEP)
  }

  get end() {
    return this.points.at(-1)
  }

  /** Adds a part of a path: from `s0` to `s1` along the edge. `crossings` lists the streets on the edge. */
  add(edge, s0, s1, crossings = []) {
    const dir = s1 > s0 ? 1 : -1
    const size = Math.abs(s1 - s0)
    const count = Math.max(1, Math.round(size / STEP))
    if (!this.points.length) this.#push({ ...pointOn(edge, s0), room: roomAt(edge, s0, dir), kind: edge.kind, y: heightOn(edge, s0, this.walk) })
    else this.#join(pointOn(edge, s0), edge, roomAt(edge, s0, dir))
    const joined = this.length
    for (let i = 1; i <= count; i++) {
      const s = s0 + ((s1 - s0) * i) / count
      this.#push({ ...pointOn(edge, s), room: roomAt(edge, s, dir), kind: edge.kind })
    }
    for (const crossing of dir > 0 ? crossings : crossings.toReversed()) {
      const [a, b] = [(crossing.from - s0) * dir, (crossing.to - s0) * dir].sort((p, q) => p - q)
      if (b <= 0 || a >= size) continue
      this.#cross({ from: joined + Math.max(0, a), to: joined + Math.min(size, b), crossing })
    }
  }

  /** The straight way to a path that starts a little away from the end of the route. */
  #join({ x, z }, { kind }, room) {
    const { end } = this
    const gap = Math.hypot(x - end.x, z - end.z)
    const narrow = [0, 1].map((side) => Math.min(room[side], end.room[side]))
    for (let i = 1, n = Math.round(gap / STEP); i <= n; i++) this.#push({ x: end.x + ((x - end.x) * i) / n, z: end.z + ((z - end.z) * i) / n, room: narrow, kind })
  }

  #push({ x, z, room, kind, y }) {
    const floor = y ?? this.walk(x, z, this.points.at(-1).y)
    this.points.push({ x, z, y: floor, room, kind })
  }

  #cross({ from, to, crossing }) {
    const last = this.crossings.at(-1)
    if (last && from - last.to < STEP) {
      last.to = Math.max(last.to, to)
      last.crossing = last.crossing.gate ? last.crossing : crossing
    } else this.crossings.push({ from, to, crossing })
  }

  /** Place, direction and room at a distance: { x, y, z, dx, dz, room, kind }. */
  at(s) {
    const { points } = this
    const f = Math.max(0, Math.min(points.length - 1.001, s / STEP))
    const i = Math.floor(f)
    const [a, b] = [points[i], points[i + 1]]
    const t = f - i
    // The direction comes from points farther apart, or people would turn at each corner of the line.
    const [c, d] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 2)]]
    const size = Math.hypot(d.x - c.x, d.z - c.z) || 1
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, dx: (d.x - c.x) / size, dz: (d.z - c.z) / size, room: [0, 1].map((k) => Math.min(a.room[k], b.room[k])), kind: a.kind }
  }

  /**
   * The line that the middle of a group really walks: beside the line of the map, with round corners. `half` is half of the width of the group,
   * and `load` is the room that a thing on their right side needs besides the body, in metres.
   * It is a route with the same streets, and its room counts from the new line.
   */
  forGroup(half, load = 0) {
    const count = this.points.length
    const beside = (i) => {
      const at = this.at(i * STEP)
      return { ...at, room: [at.room[0], at.room[1] - load] }
    }
    const asides = Array.from({ length: count }, (_, i) => middle(beside(i), half))
    // Where the path becomes narrow or loses its cars, people come nearer to its middle in good time.
    for (let i = count - 2; i >= 0; i--) asides[i] = Math.min(asides[i], asides[i + 1] + SLOPE)
    for (let i = 1; i < count; i++) asides[i] = Math.min(asides[i], asides[i - 1] + SLOPE)
    const line = Array.from({ length: count }, (_, i) => {
      const at = beside(i)
      const aside = asides[i]
      const [left, right] = at.room
      return { x: at.x - at.dz * aside, z: at.z + at.dx * aside, y: at.y, room: [left + aside, right - aside], kind: at.kind, s: i * STEP }
    })
    const even = spread(withoutLoops(line))
    for (let pass = 0; pass < ROUNDING; pass++) for (const axis of ['x', 'z']) {
      const old = even.map((p) => p[axis])
      for (let i = 1; i < even.length - 1; i++) even[i][axis] = (old[i - 1] + 2 * old[i] + old[i + 1]) / 4
    }
    const route = new Route(this)
    route.points = spread(even)
    // The distance along the new line for a distance along this one.
    const find = (s) => {
      const i = route.points.findIndex((p) => p.s >= s)
      return (i < 0 ? route.points.length - 1 : i) * STEP
    }
    route.crossings = this.crossings.map(({ from, to, crossing }) => ({ from: find(from), to: find(to), crossing }))
    return route
  }
}

/** How far to the right of the line the middle of a group walks. On a street with cars people keep to the edge. */
function middle({ room: [left, right], kind }, wide) {
  const half = KERB.has(kind) ? Math.min(wide, PAIR) : wide
  const [low, high] = [half - left, right - half]
  if (low > high) return (right - left) / 2
  return Math.max(low, KERB.has(kind) ? high : Math.min(ASIDE, high))
}

/** On the inner side of a corner the line beside another one crosses itself. This cuts the loop off. */
function withoutLoops(points) {
  const kept = []
  for (let i = 0; i < points.length; i++) {
    kept.push(points[i])
    if (i + 1 === points.length) break
    for (let k = Math.min(points.length - 2, i + LOOP); k > i + 1; k--) {
      const at = crossingOf(points[i], points[i + 1], points[k], points[k + 1])
      if (!at) continue
      kept.push({ ...points[k], ...at })
      i = k
      break
    }
  }
  return kept
}

function crossingOf(a, b, c, d) {
  const [ux, uz, vx, vz] = [b.x - a.x, b.z - a.z, d.x - c.x, d.z - c.z]
  const size = ux * vz - uz * vx
  if (Math.abs(size) < 1e-9) return null
  const t = ((c.x - a.x) * vz - (c.z - a.z) * vx) / size
  const k = ((c.x - a.x) * uz - (c.z - a.z) * ux) / size
  return t >= 0 && t <= 1 && k >= 0 && k <= 1 ? { x: a.x + ux * t, z: a.z + uz * t } : null
}

/** Points on the same line at equal distances. */
function spread(points) {
  const out = [{ ...points[0] }]
  let left = STEP
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const size = Math.hypot(b.x - a.x, b.z - a.z)
    for (; left <= size; left += STEP) {
      const t = left / size
      const mix = (key) => a[key] + (b[key] - a[key]) * t
      out.push({ ...b, x: mix('x'), z: mix('z'), y: mix('y'), s: mix('s'), room: [0, 1].map((k) => Math.min(a.room[k], b.room[k])) })
    }
    left -= size
  }
  return out
}

/** The height of the floor on an edge. The start tells whether the path goes over a bridge or under it. */
function heightOn(edge, s, walk) {
  let { y } = edge
  for (let d = 0; d <= s; d += STEP) {
    const p = pointOn(edge, d)
    y = walk(p.x, p.z, y)
  }
  return y
}
