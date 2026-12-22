/** Metres between two points of a track. */
export const STEP = 1
/** Tightest turn of the middle of a 12 m bus, in metres. */
const RADIUS = 9
/** A vehicle on a street with two directions keeps at least this far from the middle, so that two buses can pass. */
const HALF_GAP = 1.65
const LANE = 3.5
/** Lane changes and corners are spread over this many metres to each side. */
const [LANE_EASE, CORNER_EASE] = [14, 3]
/** Straight road that is added before the first and after the last stop, so the whole bus has a road under it. */
const TAIL = 16
/** The path of a turn on the spot, drawn as a loop with this radius. */
const LOOP = 9.5

/** Speed-ups, comfortable braking and sideways push, in m/s². */
export const [SPEED_UP, BRAKE, SIDEWAYS] = [1.15, 1.15, 1.3]
const KMH = 1 / 3.6
/** Buses go slower at a crossing with signals also when nobody is in the way. */
const AT_SIGNAL = 33 * KMH

const unpack = (deltas) => {
  const points = [[deltas[0] / 10, deltas[1] / 10]]
  let [x, z] = deltas
  for (let i = 2; i < deltas.length; i += 2) points.push([(x += deltas[i]) / 10, (z += deltas[i + 1]) / 10])
  return points
}

/** How far to the right of the line of a street a bus drives. */
export function laneOffset(width, lanes, oneway) {
  const half = width / 2
  const lane = Math.min(LANE, lanes ? width / lanes : oneway ? width : half)
  const middle = half - lane / 2
  return oneway ? middle : Math.max(HALF_GAP, middle)
}

/** Mean over a window to both sides. The ends keep their values. */
function ease(values, reach) {
  const n = values.length
  const sums = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + values[i]
  return values.map((_, i) => {
    const r = Math.min(reach, i, n - 1 - i)
    return (sums[i + r + 1] - sums[i - r]) / (2 * r + 1)
  })
}

/** Joins the streets of a path to points one metre apart, with the data of the street at each point. */
function centreLine(streets, path) {
  const [x, z, side, limit, deck, from, left] = [[], [], [], [], [], [], []]
  let along = 0
  let carry = 0
  path.forEach((step, k) => {
    const [deltas, width, lanes, oneway, speed, bridge, signalA, signalB] = streets[Math.abs(step) - 1]
    const line = unpack(deltas)
    if (step < 0) line.reverse()
    if (path[k - 1] === -step) turnBack(line[0], line[1])
    const offset = laneOffset(width / 10, lanes, oneway)
    const signal = step > 0 ? signalB : signalA
    const start = along
    const length = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      const size = Math.hypot(b[0] - a[0], b[1] - a[1])
      let s = carry
      for (; s < size; s += STEP) {
        push(a[0] + ((b[0] - a[0]) * s) / size, a[1] + ((b[1] - a[1]) * s) / size, along + s, offset, speed * KMH, bridge, width / 20 + offset)
        if (signal && start + length - along - s < 6) limit[limit.length - 1] = Math.min(limit.at(-1), AT_SIGNAL)
      }
      carry = s - size
      along += size
    }
  })
  function push(px, pz, at, offset, speed, bridge, room = 0) {
    x.push(px), z.push(pz), from.push(at), side.push(offset), limit.push(speed), deck.push(bridge), left.push(room)
  }
  /** A loop to the left of the street, because the two directions of a turn on the spot have no width. */
  function turnBack([cx, cz], next) {
    const size = Math.hypot(next[0] - cx, next[1] - cz)
    const [dx, dz] = [(cx - next[0]) / size, (cz - next[1]) / size]
    for (let i = 0; i < Math.round(LOOP * 8); i++) {
      const a = -Math.PI * 0.75 + (i / Math.round(LOOP * 8)) * Math.PI * 1.5
      const [f, r] = [LOOP * (1.1 + Math.cos(a)), -LOOP * Math.sin(a)]
      push(cx + dx * f - dz * r, cz + dz * f + dx * r, along, 0, 10 * KMH, 0)
    }
  }
  return { x, z, side, limit, deck, from, left }
}

/** Adds a straight road at both ends. */
function withTails(line) {
  const n = line.x.length
  const extend = (i, j, sign) => {
    const size = Math.hypot(line.x[i] - line.x[j], line.z[i] - line.z[j])
    const [dx, dz] = [(line.x[i] - line.x[j]) / size, (line.z[i] - line.z[j]) / size]
    return Array.from({ length: TAIL }, (_, k) => ({ x: line.x[i] + dx * (k + 1), z: line.z[i] + dz * (k + 1), from: line.from[i] + sign * (k + 1), side: line.side[i], limit: line.limit[i], deck: line.deck[i], left: 0 }))
  }
  const [head, tail] = [extend(0, Math.min(4, n - 1), -1).reverse(), extend(n - 1, Math.max(0, n - 5), 1)]
  return Object.fromEntries(Object.entries(line).map(([name, list]) => [name, [...head.map((p) => p[name]), ...list, ...tail.map((p) => p[name])]]))
}

function toRight({ x, z, side }) {
  const n = x.length
  const [dx, dz] = [x, z].map((v) => v.map((_, i) => v[Math.min(n - 1, i + 1)] - v[Math.max(0, i - 1)]))
  return [x.map((v, i) => v - (dz[i] / (Math.hypot(dx[i], dz[i]) || 1)) * side[i]), z.map((v, i) => v + (dx[i] / (Math.hypot(dx[i], dz[i]) || 1)) * side[i])]
}

/** Rounds only the bends that are too tight for a bus. */
function roundBends(x, z) {
  const n = x.length
  const reach = 3
  const most = (reach * STEP) ** 2 / RADIUS
  let active = new Set(x.keys())
  for (let round = 0; round < 700 && active.size; round++) {
    const next = new Set()
    for (const i of active) {
      if (i < reach || i >= n - reach) continue
      const [bx, bz] = [x[i - reach] + x[i + reach] - 2 * x[i], z[i - reach] + z[i + reach] - 2 * z[i]]
      const bend = Math.hypot(bx, bz)
      if (bend <= most) continue
      const k = Math.min(0.24, (0.5 * (bend - most)) / bend + 0.02)
      x[i] += bx * k
      z[i] += bz * k
      for (let j = Math.max(0, i - reach); j <= Math.min(n - 1, i + reach); j++) next.add(j)
    }
    active = next
  }
}

/** Points at equal distances along the finished line. `from` stays the distance along the streets. */
function evenly({ x, z, from, limit, deck, left }) {
  const out = { x: [], z: [], from: [], limit: [], deck: [], left: [] }
  let carry = 0
  for (let i = 1; i < x.length; i++) {
    const size = Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])
    let s = carry
    for (; s < size; s += STEP) {
      const t = s / size
      out.x.push(x[i - 1] + (x[i] - x[i - 1]) * t)
      out.z.push(z[i - 1] + (z[i] - z[i - 1]) * t)
      out.from.push(from[i - 1] + (from[i] - from[i - 1]) * t)
      out.limit.push(Math.min(limit[i - 1], limit[i]))
      out.deck.push(Math.max(deck[i - 1], deck[i]))
      out.left.push(Math.min(left[i - 1], left[i]))
    }
    carry = s - size
  }
  return out
}

/** The highest speed at each point, from the signs, the bends, and what a bus can brake and speed up. */
function speeds({ x, z, limit }) {
  const n = x.length
  const reach = 4
  const v = Float32Array.from(limit, (l, i) => {
    const [a, b] = [Math.max(0, i - reach), Math.min(n - 1, i + reach)]
    const turn = Math.hypot(x[a] + x[b] - 2 * x[i], z[a] + z[b] - 2 * z[i]) / (reach * STEP) ** 2
    return Math.min(l, Math.sqrt(SIDEWAYS / Math.max(turn, 1e-4)))
  })
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * SPEED_UP * STEP))
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE * STEP))
  return v
}

/**
 * The line that the front axle of a bus follows on its right side of the road, from a path of the street graph.
 * `stops` are distances along the streets, and become distances along the track.
 * `deck` is 1 on a bridge, and `left` has the metres from the track to the left edge of the street.
 */
export function buildTrack(streets, { path, stops }) {
  const line = withTails(centreLine(streets, path))
  line.side = ease(line.side, LANE_EASE)
  line.x = ease(line.x, CORNER_EASE)
  line.z = ease(line.z, CORNER_EASE)
  const [x, z] = toRight(line).map((v) => ease(v, CORNER_EASE))
  let even = evenly({ ...line, x, z })
  // Rounding moves the points together, and then the bend looks wider than it is.
  for (let k = 0; k < 4; k++) {
    roundBends(even.x, even.z)
    even = evenly(even)
  }
  let i = 0
  const places = stops.map(([, at]) => {
    while (i < even.from.length - 1 && even.from[i] < at) i++
    return i * STEP
  })
  const v = speeds(even)
  // Time without stops, for the forecast of arrivals.
  const time = new Float32Array(v.length)
  for (let k = 1; k < v.length; k++) time[k] = time[k - 1] + (2 * STEP) / (v[k] + v[k - 1])
  return { x: Float32Array.from(even.x), z: Float32Array.from(even.z), deck: Uint8Array.from(even.deck), left: Float32Array.from(even.left), speed: v, time, stops: places, length: (v.length - 1) * STEP }
}

/** Value of a list of the track at a distance along it. */
export function valueAt(list, s) {
  const i = Math.max(0, Math.min(list.length - 1.001, s / STEP))
  const k = Math.floor(i)
  return list[k] + (list[k + 1] - list[k]) * (i - k)
}

/** Length of a change to the next lane, and how far that lane is to the left, in metres. */
export const [CHANGE, NEXT_LANE] = [12, 3.2]
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

/** A point on the track. A `detour` { from, to } leads around something that stands there, in the lane to the left. */
export function pointAt(track, s, detour) {
  const [x, z] = [valueAt(track.x, s), valueAt(track.z, s)]
  if (!detour || s <= detour.from || s >= detour.to) return [x, z]
  const aside = NEXT_LANE * Math.min(smooth((s - detour.from) / CHANGE), smooth((detour.to - s) / CHANGE))
  const [dx, dz] = [valueAt(track.x, s + 1) - valueAt(track.x, s - 1), valueAt(track.z, s + 1) - valueAt(track.z, s - 1)]
  const size = Math.hypot(dx, dz) || 1
  return [x + (dz / size) * aside, z - (dx / size) * aside]
}
