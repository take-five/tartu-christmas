// Points along a path are tested this often. A fence is thinner than one step, but nobody fits through it.
const STEP = 0.5
/** Free room beside a path is stored in these steps, up to nine of them. */
const ROOM = 0.2
const MOST = 9
/** Height that a person can go up or down in one step of the path. */
const CLIMB = 0.55
/** People keep to the kerb of streets for cars. */
const KERB = new Set(['residential', 'service', 'unclassified', 'living_street'])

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
  const outer = Math.min(MOST, Math.floor((width / 2 - 0.1) / ROOM))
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
    // People cut corners a little, so the room of a point is also that of its neighbours.
    const digits = (side) => points.map((_, i) => Math.min(...points.slice(Math.max(0, i - 1), i + 2).map((p) => p[side]))).join('')
    return { kind, y: Math.round(from.y * 100) / 100, line: [from.s ? [from.x, from.z] : line[0], ...corners, to.s === whole.length ? line.at(-1) : [to.x, to.z]], left: digits('left'), right: digits('right') }
  })
}

/** Joins walkable pieces into a graph. */
export function connect(pieces) {
  const edges = pieces.map(createEdge)
  const exits = new Map()
  for (const edge of edges) {
    for (const [node, dir] of [[edge.a, 1], [edge.b, -1]]) exits.set(node, [...(exits.get(node) ?? []), { edge, dir }])
  }
  return { edges, exits: (node) => exits.get(node) }
}

function createEdge(piece) {
  const { line } = piece
  const along = [0]
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  return { crowd: 1, ...piece, along, length: along.at(-1), a: key(line[0]), b: key(line.at(-1)) }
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
  const i = Math.max(0, Math.min(left.length - 1, Math.round((s / length) * (left.length - 1))))
  const room = [left[i] * ROOM, right[i] * ROOM]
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
