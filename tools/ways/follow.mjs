// Walks the real player along a line of the map, and finds the places where they can not go on.
import { boxOf } from '../../src/geo/Lookup.js'
import { closestOnSegment, distanceToSegment, inside } from '../../src/geo/polygon.js'

/** One step of the player in metres. A run at 60 pictures per second has steps of 0.09 m. */
const STEP = 0.1
/** A player who meets an obstacle looks for a way round it on a grid with this distance between its points. */
const GRID = 0.25
/** The way round may leave the way by this much. */
const ASIDE = 1
/** Paths often end at the door of a house or in the middle of a street. */
const ARRIVED = 1.5
const [BACK, AHEAD] = [6, 25]
const RADIUS = 0.35

const lengthOf = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** A line with the place at a distance along it, and the distance of the nearest point. */
function track(line) {
  const parts = line.slice(1).map((b, i) => [line[i], b]).filter((p) => lengthOf(p) > 0.01)
  let length = 0
  const starts = parts.map((p) => (length += lengthOf(p)) - lengthOf(p))
  return {
    length,
    at(s) {
      let i = parts.length - 1
      while (i > 0 && starts[i] > s) i--
      const [a, b] = parts[i]
      const t = Math.max(0, Math.min(1, (s - starts[i]) / lengthOf(parts[i])))
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    },
    /** The nearest place with a distance between s0 and s1: { s, d }. */
    near(x, z, s0, s1) {
      let best = { d: Infinity }
      parts.forEach(([a, b], i) => {
        if (starts[i] > s1 || starts[i] + lengthOf([a, b]) < s0) return
        const p = closestOnSegment(x, z, a, b)
        const d = Math.hypot(p[0] - x, p[1] - z)
        if (d < best.d) best = { d, s: starts[i] + lengthOf([a, p]) }
      })
      return best
    },
  }
}

/** A block at the start of a way, as a player sees it who comes from the other end: [block, way]. A way can begin at the door of a house. */
export function seenFromOutside(block, way) {
  if (block.s > 0) return [block, way]
  const { length } = track(way.line)
  return [{ ...block, s: length - block.to, to: length }, { ...way, line: way.line.toReversed() }]
}

const stateOf = ({ x, z, floor }) => ({ x, z, floor })

/** Moves the player to a point in steps. Returns true when they reach it. */
function moveTo(walker, x, z, near = 0.12) {
  for (let i = 0; i < 40; i++) {
    const [dx, dz] = [x - walker.x, z - walker.z]
    const d = Math.hypot(dx, dz)
    if (d < near) return true
    const [px, pz] = [walker.x, walker.z]
    const k = Math.min(1, STEP / d)
    walker.move(dx * k, dz * k)
    if (Math.hypot(walker.x - px, walker.z - pz) < 0.02) return false
  }
  return false
}

/** Looks for a way past an obstacle. The player ends on the line behind it, or stays where they were. */
function goRound(walker, path, s, half) {
  const start = stateOf(walker)
  const [s0, s1] = [Math.max(0, s - BACK), Math.min(path.length, s + AHEAD)]
  const goal = Math.min(path.length - 0.3, s + 1.2)
  const key = (x, z) => `${Math.round(x / GRID)},${Math.round(z / GRID)}`
  const seen = new Set([key(start.x, start.z)])
  let open = [start]
  let far = s
  while (open.length) {
    const next = []
    for (const from of open) for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const [x, z] = [(Math.round(from.x / GRID) + i) * GRID, (Math.round(from.z / GRID) + k) * GRID]
      if (seen.has(key(x, z))) continue
      const place = path.near(x, z, s0, s1)
      if (place.d > half + ASIDE) continue
      Object.assign(walker, from)
      if (!moveTo(walker, x, z)) continue
      seen.add(key(x, z))
      far = Math.max(far, place.s)
      if (place.s >= goal && place.d < Math.max(0.6, half)) return { s: place.s }
      next.push(stateOf(walker))
    }
    open = next
  }
  Object.assign(walker, start)
  return { far }
}

/** True when a player fits here without a push. */
function fits(walker, x, z) {
  const [px, pz] = walker.pushed(x, z)
  return Math.hypot(px - x, pz - z) < 0.25 && walker.isGround(px, pz)
}

const floorAt = ({ world: { city: { terrain } } }, bridge, x, z) => terrain.walk(x, z, bridge ? 1e3 : -1e3)

/**
 * The places where a player can not follow a way { line, bridge }: [{ s, to, x, z, floor }]. `half` is half of its width,
 * `s` is the distance along the line, and at `to` the player fits on the line again.
 */
export function blocksOn(walker, way, half) {
  const low = blocksFrom(walker, way, half)
  // A way can begin on the end of a bridge or of a tunnel, and the map does not say at which height.
  const high = low.length && !way.bridge ? blocksFrom(walker, { ...way, bridge: true }, half) : low
  return high.length < low.length ? high : low
}

function blocksFrom(walker, { line, bridge }, half) {
  const path = track(line)
  const blocks = []
  const put = (s) => {
    const [x, z] = path.at(s)
    walker.floor = floorAt(walker, bridge, x, z)
    if (!fits(walker, x, z)) return false
    Object.assign(walker, { x, z })
    return true
  }
  let s = 0
  while (s < path.length && !put(s)) s += 0.25
  // The start can be inside a house or in the middle of a tree.
  if (s >= path.length) return path.length > 2 * ARRIVED ? [{ s: 0, to: path.length, ...spot(0) }] : []
  if (s > ARRIVED) blocks.push({ s: 0, to: s, ...spot(s, -1) })

  function spot(at) {
    const [x, z] = path.at(at)
    return { x, z, floor: walker.floor }
  }

  while (path.length - s > 0.3) {
    const target = Math.min(path.length, s + 0.5)
    if (moveTo(walker, ...path.at(target), 0.2)) {
      s = target
      continue
    }
    const found = goRound(walker, path, s, half)
    if (found.s) {
      s = found.s
      continue
    }
    const at = Math.max(s, found.far)
    if (path.length - at < ARRIVED) break
    const block = { s: at, ...spot(at) }
    s = at + 0.5
    while (s < path.length && !put(s)) s += 0.25
    blocks.push({ ...block, to: Math.min(s, path.length) })
  }
  return blocks
}

/** Says what stands in the way at a block: { reason, detail }. */
export function reasonOf({ city, walker, collidersAround }, { line }, block) {
  const path = track(line)
  const { terrain } = city
  walker.floor = block.floor
  let found = null
  const endsIn = (ring) => [0.5, 1].every((t) => inside(ring, ...path.at(block.s + 1 + (path.length - block.s - 1) * t)))
  for (let s = Math.max(0, block.s - 0.5); s <= Math.min(path.length, block.s + 2) && !found; s += 0.1) {
    const [x, z] = path.at(s)
    const house = city.buildingLookup.at(x, z, RADIUS).find((b) => !b.landmark && near(b.ring, x, z))
    if (house) {
      return { reason: endsIn(house.ring) ? 'way ends in a house' : 'house', detail: house.id }
    }
    const c = collidersAround(x, z).find((c) => block.floor >= (c.y0 ?? -Infinity) && block.floor < (c.y1 ?? Infinity) && touches(c, x, z))
    if (c) {
      const plot = c.kind === 'landmark' && city.landmarks.map((l) => ({ id: l.id, d: Math.min(...l.ring.map((p) => Math.hypot(p[0] - x, p[1] - z)), near(l.ring, x, z) ? 0 : Infinity) })).sort((a, b) => a.d - b.d)[0]
      found = { reason: plot && c.ring && endsIn(c.ring) ? 'way ends in a house' : c.kind, detail: plot ? plot.id : undefined }
    }
  }
  if (found) return found
  const heights = Array.from({ length: 26 }, (_, i) => path.at(Math.min(path.length, Math.max(0, block.s - 0.5 + i * 0.1)))).map(([x, z]) => ({ y: terrain.walk(x, z, block.floor), wet: terrain.water(x, z) }))
  if (heights.some((h) => h.wet)) return { reason: 'water' }
  const ys = heights.map((h) => h.y)
  return { reason: 'step in the ground', detail: `${(ys.at(-1) - ys[0]).toFixed(1)} m` }
}

const near = (ring, x, z) => inside(ring, x, z) || ring.some((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]) < RADIUS)

function touches(c, x, z) {
  if (c.ring) return near(c.ring, x, z)
  return (c.from ? distanceToSegment(x, z, c.from, c.to) : Math.hypot(c.x - x, c.z - z)) < c.r + RADIUS
}

export const boxAround = ({ line }) => boxOf(line, ASIDE)
