import { area, closestOnSegment, edge } from '../geo/polygon.js'

/** The usual distance between the columns, and their size. */
const [BAY, COLUMN] = [4.6, 0.45]
/** An arcade that ends this near to a corner of the house is open at that end. */
const CORNER = 0.6

const along = ([x, z], [dx, dz], s) => [x + dx * s, z + dz * s]

/**
 * The parts of an arcade { wall: [from, to], depth } in the outline of a house. An arcade is a covered way behind columns, in
 * the ground floor of the house along one of its walls. The result has the `notch` in the outline, as the corners from the one
 * end of the arcade to the other one, the `columns` as rings, and the `gaps` between them as { i, corners }, with the wall `i`.
 */
export function placeArcade(ring, { wall: [from, to], depth }) {
  const middle = [0, 1].map((k) => (from[k] + to[k]) / 2)
  const off = (i) => {
    const { a, b } = edge(ring, i)
    const p = closestOnSegment(...middle, a, b)
    return Math.hypot(p[0] - middle[0], p[1] - middle[1])
  }
  const i = ring.reduce((best, _, k) => (off(k) < off(best) ? k : best), 0)
  const { a, length, dir, normal } = edge(ring, i)
  const inwards = normal.map((v) => -v)
  const places = [from, to].map((p) => (p[0] - a[0]) * dir[0] + (p[1] - a[1]) * dir[1]).sort((p, q) => p - q)
  const [before, after] = [(i + ring.length - 1) % ring.length, (i + 1) % ring.length]
  // The wall beside an open end must go to the back of the arcade, or there is no way out.
  const isOpen = (k, gap) => gap < CORNER && edge(ring, k).length > depth && Math.abs(edge(ring, k).dir[0] * dir[0] + edge(ring, k).dir[1] * dir[1]) < 0.3
  const open = [isOpen(before, places[0]), isOpen(after, length - places[1])]
  const [s0, s1] = [open[0] ? 0 : Math.max(0, places[0]), open[1] ? length : Math.min(length, places[1])]

  // At an open end the back wall ends in the wall beside it, which need not stand at a right angle.
  const corners = [s0, s1].map((s) => along(a, dir, s))
  const ways = open.map((yes, end) => {
    if (!yes) return inwards
    const { dir: d } = edge(ring, end ? after : before)
    const way = end ? d : d.map((v) => -v)
    const lean = way[0] * inwards[0] + way[1] * inwards[1]
    return way.map((v) => v / lean)
  })
  const back = corners.map((p, end) => along(p, ways[end], depth))

  const count = Math.max(1, Math.round((s1 - s0) / BAY))
  const starts = Array.from({ length: count + 1 }, (_, k) => s0 + ((s1 - s0 - COLUMN) * k) / count)
  // A closed end has the wall of the house in place of a column.
  const standing = starts.filter((_, k) => (k > 0 || open[0]) && (k < count || open[1]))
  const columns = standing.map((s) => [[s, 0], [s + COLUMN, 0], [s + COLUMN, COLUMN], [s, COLUMN]].map(([u, v]) => along(along(a, dir, u), inwards, v)))
  const edges = [...(open[0] ? [] : [s0]), ...standing.flatMap((s) => [s, s + COLUMN]), ...(open[1] ? [] : [s1])]
  if (open[0]) edges.shift()
  if (open[1]) edges.pop()
  const gaps = Array.from({ length: edges.length / 2 }, (_, k) => ({ i, corners: [along(a, dir, edges[2 * k]), along(a, dir, edges[2 * k + 1])] }))
  open.forEach((yes, end) => {
    if (yes) gaps.push({ i: end ? after : before, corners: [along(corners[end], ways[end], COLUMN), back[end]] })
  })
  return { i, open, corners, back, columns, gaps, inwards }
}

/** The parts of an outline that stay solid beside an arcade: the outline with a notch, and the columns. */
export function solidBeside(ring, arcade) {
  const { i, open, corners, back, columns } = placeArcade(ring, arcade)
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01
  const notch = [...(open[0] ? [] : [corners[0]]), ...back, ...(open[1] ? [] : [corners[1]])]
  const rest = ring.flatMap((p, k) => {
    if (k === i) return [...(same(p, corners[0]) ? [] : [p]), ...notch]
    return k === (i + 1) % ring.length && same(p, corners[1]) ? [] : [p]
  })
  return [rest, ...columns].filter((part) => area(part) > 0)
}
