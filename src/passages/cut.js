import { inside } from '../geo/polygon.js'
import { solidBeside } from './arcade.js'

/** A passage of the map ends at the wall, or some centimetres before it. */
const BEYOND = 1

/** The straight sides of a passage { line: [from, to], width }, as { from, dir, side: +1 or -1 }. */
function sidesOf({ line: [from, to], width }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const dir = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  return [-1, 1].map((side) => ({ dir, length, start: [from[0] - (dir[1] * width * side) / 2, from[1] + (dir[0] * width * side) / 2] }))
}

/** Where one side of a passage goes into a house and out of it: { i, t, s, at }, with `t` from 0 to 1 along the edge `i`. */
function crossings(ring, { start, dir, length }) {
  const found = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const across = ([x, z]) => (x - start[0]) * dir[1] - (z - start[1]) * dir[0]
    const [da, db] = [across(a), across(b)]
    if (da > 0 === db > 0) return []
    const t = da / (da - db)
    const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const s = (at[0] - start[0]) * dir[0] + (at[1] - start[1]) * dir[1]
    return s > -BEYOND && s < length + BEYOND ? [{ i, t, s, at }] : []
  })
  found.sort((p, q) => p.s - q.s)
  return found.length > 1 ? [found[0], found.at(-1)] : null
}

/**
 * The two ends of a passage in the outline of a house. Each end is { i, corners }, where `i` is the wall and `corners` are the
 * places of both sides of the passage on it. The result is null when the passage does not go through the house, or when an end is
 * at a corner of the house.
 */
export function endsOf(ring, passage) {
  const sides = sidesOf(passage).map((side) => crossings(ring, side))
  if (!sides[0] || !sides[1]) return null
  const ends = [0, 1].map((k) => ({ i: sides[0][k].i, same: sides[0][k].i === sides[1][k].i, corners: sides.map((s) => s[k].at), sides: sides.map((s) => s[k]) }))
  return ends.every((e) => e.same) && ends[0].i !== ends[1].i ? ends : null
}

/** The corners of the outline from one place on it to another one, in the order of the outline. */
export function along(ring, from, to) {
  const points = [from.at]
  let { i, t } = from
  while (i !== to.i || t > to.t) {
    i = (i + 1) % ring.length
    t = 0
    points.push(ring[i])
  }
  return [...points, to.at]
}

/** The parts of an outline that stay solid when passages go through the house, or arcades along its walls. */
export function solidParts(ring, passages) {
  const arcades = passages.filter((p) => p.wall)
  // The first ring is the house, and the other ones are columns.
  const start = arcades.reduce(([house, ...columns], arcade) => [...solidBeside(house, arcade), ...columns], [ring])
  return passages.filter((p) => p.line).reduce((rings, passage) => rings.flatMap((part) => {
    const ends = endsOf(part, passage)
    if (!ends) return [part]
    const [near, far] = ends.map(({ sides }) => sides)
    // The outline meets one side of the passage first, and goes round the house to the other end from there.
    const first = near[0].t < near[1].t ? 0 : 1
    return [along(part, near[1 - first], far[1 - first]), along(part, far[first], near[first])]
  }), start)
}

/** True in a passage of a house with an outline and `solid` parts. */
export const inPassage = ({ ring, solid }, x, z) => Boolean(solid) && inside(ring, x, z) && !solid.some((part) => inside(part, x, z))

/** The openings in the wall `i` of passages from `measuredPassages`: { s0, s1, top, room }, in metres along the wall. */
export const holesOf = ({ at, r }, i, passages) => passages.flatMap(({ ends, top, room }) => ends.filter((end) => end.i === i).map(({ corners }) => {
  const [x0, , z0] = at(0, 0)
  const [s0, s1] = corners.map(([x, z]) => (x - x0) * r[0] + (z - z0) * r[1]).sort((p, q) => p - q)
  return { s0, s1, top, room }
}))

/** The part of a list of wall tops { s0, s1, y0, y1 } from `a` to `b`, with `s` counted from `a`. */
export const topsBetween = (tops, a, b) => tops.filter((t) => t.s1 > a + 0.01 && t.s0 < b - 0.01).map(({ s0, s1, y0, y1 }) => {
  const y = (s) => y0 + ((y1 - y0) * (s - s0)) / (s1 - s0)
  const [from, to] = [Math.max(s0, a), Math.min(s1, b)]
  return { s0: from - a, s1: to - a, y0: y(from), y1: y(to) }
})

/** Splits a wall from 0 to `length` at its openings: [{ s0, s1, hole }]. */
export function splitAt(length, holes) {
  const parts = []
  let from = 0
  for (const hole of holes.toSorted((p, q) => p.s0 - q.s0)) {
    if (hole.s1 < 0.01 || hole.s0 > length - 0.01) continue
    if (hole.s0 - from > 0.01) parts.push({ s0: from, s1: hole.s0 })
    parts.push({ s0: Math.max(0, hole.s0), s1: Math.min(length, hole.s1), hole })
    from = hole.s1
  }
  if (length - from > 0.01) parts.push({ s0: from, s1: length })
  return parts
}
