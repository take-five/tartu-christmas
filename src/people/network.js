import { boxOf } from '../geo/Lookup.js'
import { closestOnSegment } from '../geo/polygon.js'

// Points along a path are tested this often. A fence is thinner than one step, but nobody fits through it.
const STEP = 0.5
/** Free room beside a path is stored in these steps, as one digit of base 36 for about two metres of the path. */
export const ROOM = 0.2
const [MOST, DIGITS] = [35, 36]
const THIN = 2
/** People cut corners by about this much along the path, in metres. */
const CUT = 1.05
/** Height that a person can go up or down in one step of the path. */
const CLIMB = 0.55
/** People keep to the kerb of streets for cars. */
export const KERB = new Set(['residential', 'service', 'unclassified', 'living_street'])
/** They also use this much of the verge, because cars drive on the street. */
const VERGE = 0.6

const key = ([x, z]) => `${Math.round(x * 10)},${Math.round(z * 10)}`
const lengthOf = (line) => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0)

/** Splits lines at the points that they share. */
export function splitAtJunctions(lines) {
  const uses = new Map()
  for (const { line } of lines) for (const p of line) uses.set(key(p), (uses.get(key(p)) ?? 0) + 1)
  return lines.flatMap(({ line, ...rest }) => {
    const parts = []
    let from = 0
    for (let i = 1; i < line.length; i++) {
      if (i < line.length - 1 && uses.get(key(line[i])) < 2) continue
      parts.push({ ...rest, line: line.slice(from, i + 1) })
      from = i
    }
    return parts
  })
}

/**
 * Finds where people fit on a road line { kind, width, line, bridge }. The result is the walkable
 * pieces with `y` at the start and with the free room to the left and to the right of the line.
 * `free(x, z, y)` tells whether a body fits there, and `walk(x, z, fromY)` gives the floor.
 */
export function walkable({ line, kind, width, bridge }, { free, walk }) {
  const outer = Math.min(MOST, Math.floor((width / 2 + (KERB.has(kind) ? VERGE : 0) - 0.1) / ROOM))
  const whole = createEdge({ line, kind, left: '', right: '' })
  const count = Math.max(1, Math.ceil(whole.length / STEP))
  const pieces = [[]]
  let y = bridge ? 1e3 : -1e3
  for (let i = 0; i <= count; i++) {
    const s = (whole.length * i) / count
    const { x, z, dx, dz } = pointOn(whole, s)
    const floor = walk(x, z, y)
    const steep = pieces.at(-1).length > 0 && Math.abs(floor - y) > CLIMB
    y = floor
    const room = (side) => {
      let n = 0
      while (n < outer && free(x - dz * side * (n + 1) * ROOM, z + dx * side * (n + 1) * ROOM, y)) n++
      return n
    }
    const fits = free(x, z, y)
    if ((steep || !fits) && pieces.at(-1).length) pieces.push([])
    if (fits) pieces.at(-1).push({ s, x, z, y, left: room(-1), right: room(1) })
  }
  return pieces.filter((p) => p.length > 2).map((points) => {
    const [from, to] = [points[0], points.at(-1)]
    const corners = line.filter((_, i) => whole.along[i] > from.s + 1e-6 && whole.along[i] < to.s - 1e-6)
    const [size, count] = [to.s - from.s, Math.max(1, Math.round((to.s - from.s) / THIN))]
    // People cut corners, so a digit also counts the points just before and after its part.
    const digits = (side) => Array.from({ length: count }, (_, i) => {
      const [low, high] = [i, i + 1].map((k) => from.s + (size * k) / count)
      return Math.min(...points.filter((p) => p.s > low - CUT && p.s < high + CUT).map((p) => p[side])).toString(DIGITS)
    }).join('')
    return { kind, y: Math.round(from.y * 100) / 100, line: [from.s ? [from.x, from.z] : line[0], ...corners, to.s === whole.length ? line.at(-1) : [to.x, to.z]], left: digits('left'), right: digits('right') }
  })
}

/** A graph of walkable pieces. It grows and shrinks by groups, because the parts of the city load one after the other. */
export class Network {
  edges = []
  /** Changes with every group that comes or goes. */
  version = 0
  #groups = new Map()
  #exits = new Map()

  get names() {
    return [...this.#groups.keys()]
  }

  has(name) {
    return this.#groups.has(name)
  }

  add(name, pieces) {
    const edges = pieces.map(createEdge)
    this.#groups.set(name, edges)
    for (const edge of edges) for (const [node, dir] of [[edge.a, 1], [edge.b, -1]]) {
      if (!this.#exits.has(node)) this.#exits.set(node, [])
      this.#exits.get(node).push({ edge, dir })
    }
    this.#changed()
  }

  remove(name) {
    for (const edge of this.#groups.get(name)) for (const node of new Set([edge.a, edge.b])) {
      const left = this.#exits.get(node).filter((way) => way.edge !== edge)
      if (left.length) this.#exits.set(node, left)
      else this.#exits.delete(node)
    }
    this.#groups.delete(name)
    this.#changed()
  }

  /** The ways that start at a point: { edge, dir }. */
  exits(node) {
    return this.#exits.get(node) ?? []
  }

  #changed() {
    this.edges = [...this.#groups.values()].flat()
    this.version++
  }
}

/** Joins walkable pieces into a graph. */
export function connect(pieces) {
  const network = new Network()
  network.add('all', pieces)
  return network
}

function createEdge(piece) {
  const { line } = piece
  const along = [0]
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  return { crowd: 1, ...piece, along, length: along.at(-1), a: key(line[0]), b: key(line.at(-1)), box: boxOf(line) }
}

/** Position and direction at a distance along an edge. */
export function pointOn({ line, along, length }, s) {
  const d = Math.max(0, Math.min(length, s))
  let i = 1
  while (i < along.length - 1 && along[i] < d) i++
  const [a, b] = [line[i - 1], line[i]]
  const size = along[i] - along[i - 1] || 1
  const t = (d - along[i - 1]) / size
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / size, dz: (b[1] - a[1]) / size }
}

/** Free room on both sides at a distance along an edge: [left, right] in metres, seen in the direction `dir`. */
export function roomAt({ left, right, length }, s, dir) {
  const i = Math.max(0, Math.min(left.length - 1, Math.floor((s / length) * left.length)))
  const room = [left, right].map((side) => parseInt(side[i], DIGITS) * ROOM)
  return dir > 0 ? room : [room[1], room[0]]
}

/** How far to the right of the line a person likes to walk. `lane` from 0 to 1 is their habit. */
export const sideFor = ({ kind }, lane, room) => (KERB.has(kind) ? Math.max(0.2, room - 0.6 * lane) : Math.min(0.3 + 1.3 * lane, room))

/** Removes groups of pieces that are too short together for a walk. */
export function withoutIslands(pieces, shortest) {
  const group = new Map()
  const root = (k) => (group.get(k) === k || !group.has(k) ? k : root(group.get(k)))
  const ends = ({ line }) => [key(line[0]), key(line.at(-1))]
  for (const p of pieces) {
    const [a, b] = ends(p).map(root)
    group.set(a, a).set(b, a)
  }
  const sizes = new Map()
  for (const p of pieces) sizes.set(root(ends(p)[0]), (sizes.get(root(ends(p)[0])) ?? 0) + lengthOf(p.line))
  return pieces.filter((p) => sizes.get(root(ends(p)[0])) >= shortest)
}

/** The place on a path that is nearest to a point and not farther than `reach`: { away, edge, s, side }, or null. `side` is 1 or -1 beside the path and 0 on it. */
export function nearestPath(network, [x, z], reach) {
  let best = { away: reach }
  for (const edge of network.edges) {
    const { box, line, along } = edge
    if (x < box[0] - reach || x > box[1] + reach || z < box[2] - reach || z > box[3] + reach) continue
    for (let i = 1; i < line.length; i++) {
      const [px, pz] = closestOnSegment(x, z, line[i - 1], line[i])
      const away = Math.hypot(px - x, pz - z)
      if (away >= best.away) continue
      const side = (z - pz) * (line[i][0] - line[i - 1][0]) - (x - px) * (line[i][1] - line[i - 1][1])
      best = { away, edge, s: along[i - 1] + Math.hypot(px - line[i - 1][0], pz - line[i - 1][1]), side: away > 0.5 ? Math.sign(side) : 0 }
    }
  }
  return best.edge ? best : null
}
