import { rgb } from '../geo/MeshBuilder.js'
import { simplify } from '../geo/polygon.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { endsOf, solidParts } from './cut.js'
import { PASSAGES } from './list.js'

const PAVING = rgb('#77736c')
const LAMP = [4, 3.4, 2.4]
/** Masonry above a passage, below the eave or the next storey. */
const LINTEL = 0.35
const FOOT = 0.4
/** The paving lies this far above the ground, because two surfaces in one plane flicker. */
const LIFT = 0.03
const LAMP_EVERY = 12

/** Adds the passages of a house: `solid` has the parts of its outline that people can not walk through. */
export const withPassages = (house) => {
  const passages = PASSAGES[house.id]
  return passages ? { ...house, passages, solid: solidParts(simplify(house.ring), passages) } : house
}

/**
 * The passages of a house with their ends in its walls and with `top`, the height of their ceiling above the base.
 * `ring` is the outline of the drawn walls, and `limit(i)` is the highest possible opening in the wall `i`.
 */
export function measuredPassages(passages = [], ring, ground, limit) {
  return passages.flatMap((passage) => {
    const ends = endsOf(ring, passage)
    if (!ends) return []
    const floor = Math.max(...ends.flatMap(({ corners }) => corners.map((p) => ground(...p))))
    return [{ ...passage, ends, top: Math.min(floor + passage.height, ...ends.map(({ i }) => limit(i) - LINTEL)) }]
  })
}

/** The walls, the ceiling, the paving and the lamps of a passage. Heights count from the base of the house. */
export function addPassage(ctx, { ends, top }, { ground, colour, near }) {
  const [[a, b], [c, d]] = ends.map((e) => e.corners)
  const between = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const length = Math.hypot(c[0] - a[0], c[1] - a[1])
  const count = Math.max(1, Math.round(length))
  const heights = Array.from({ length: count + 1 }, (_, k) => [between(a, c, k / count), between(b, d, k / count)]).flat().map((p) => ground(...p))
  const low = Math.min(...heights) - FOOT
  const width = Math.hypot(b[0] - a[0], b[1] - a[1])
  const across = [(b[0] - a[0]) / width, (b[1] - a[1]) / width]
  const lift = ([x, z], y) => [x, y, z]

  ctx.plaster.surface = surfaceValue(SURFACE.roughcast)
  for (const [p, q, side] of [[a, c, 1], [b, d, -1]]) {
    ctx.plaster.poly([lift(p, low), lift(q, low), lift(q, top), lift(p, top)], [across[0] * side, 0, across[1] * side], colour)
  }
  ctx.plaster.poly([lift(a, top), lift(b, top), lift(d, top), lift(c, top)], [0, -1, 0], colour)

  const lamps = Math.max(1, Math.round(length / LAMP_EVERY))
  for (let k = 0; k < lamps; k++) {
    const [x, z] = between(between(a, b, 0.5), between(c, d, 0.5), (k + 0.5) / lamps)
    const corner = (u, v) => [x + u, top - 0.03, z + v]
    ctx.glow.poly([corner(-0.16, -0.16), corner(0.16, -0.16), corner(0.16, 0.16), corner(-0.16, 0.16)], [0, -1, 0], LAMP)
    ctx.field.add(x, top - 0.5, z, '#ffd9a0', 7, 8)
  }
  if (!near) return
  const strips = Math.max(1, Math.round(width))
  const point = (k, m) => {
    const p = between(between(a, b, m / strips), between(c, d, m / strips), k / count)
    return lift(p, ground(...p) + LIFT)
  }
  for (let k = 0; k < count; k++) for (let m = 0; m < strips; m++) ctx.plaster.poly([point(k, m), point(k, m + 1), point(k + 1, m + 1), point(k + 1, m)], [0, 1, 0], PAVING)
}
