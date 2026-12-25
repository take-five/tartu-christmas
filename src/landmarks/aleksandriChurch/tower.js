import { ROOF, surfaceValue } from '../../city/wallSurfaces.js'
import { loft } from '../masonry.js'
import { pierced } from '../parts/pierced.js'
import { BELL, TOWER } from './plan.js'
import { BRICK, COPPER, NEW_COPPER, RENDER, ZINC, arched, dome, pipe, slab, wallOf } from './parts.js'

const { x0, x1, z0, z1, base, eave, gable, tent } = TOWER
const [X, Z] = [(x0 + x1) / 2, (z0 + z1) / 2]
/** Both halves of the bell, from the left foot to the right foot. */
const CURVE = [...BELL.map(([u, y]) => [-u, y]).reverse(), ...BELL.slice(1)]

/** One side: three windows below a gable, with a pier and a small pointed gable at each corner. */
function face(c, w) {
  const { ctx, near } = c
  const m = w.length / 2
  const curve = CURVE.map(([u, y]) => [m + u, y])
  pierced(ctx.plaster, w, [[0, base], [w.length, base], [w.length, eave], ...[...curve].reverse(), [0, eave]], RENDER)
  // The roof behind the gable goes back into the tent.
  curve.slice(1).forEach((q, i) => {
    const p = curve[i]
    slab(ctx.roof, [w.at(...p, 0.2), w.at(...q, 0.2), w.at(...q, -m), w.at(...p, -m)], COPPER)
    if (!near) return
    // A moulding follows the edge, with bare bricks at its top.
    const [a, b] = [p, q].map(([s, y]) => [m + (s - m) * 0.93, y - 0.3])
    ctx.plaster.poly([w.at(...p, 0.1), w.at(...q, 0.1), w.at(...b, 0.1), w.at(...a, 0.1)], [w.n[0], 0, w.n[1]], Math.abs(p[0] + q[0] - 2 * m) < 3 ? BRICK : RENDER)
    ctx.plaster.poly([w.at(...a, 0.1), w.at(...b, 0.1), w.at(...b, 0), w.at(...a, 0)], [0, -1, 0], RENDER)
  })
  arched(c, w, m, 28.1, 1.35, 2.9, { rim: RENDER, grille: false })
  for (const e of [-2.05, 2.05]) arched(c, w, m + e, 28.1, 1.3, 1.75, { rim: RENDER, grille: false })
  for (const [u, way] of [[0.6, 1], [w.length - 0.6, -1]]) {
    ctx.plaster.box(w, u - 0.6, u + 0.6, base, 30, 0, 0.14, RENDER)
    const small = [[u - 0.6, 30], [u + 0.6, 30], [u + 0.6, 30.5], [u + 0.42, 30.85], [u, 31.35], [u - 0.42, 30.85], [u - 0.6, 30.5]]
    pierced(ctx.plaster, w, small, RENDER, { d: 0.14 })
    small.slice(2).forEach((p, i, all) => {
      const q = all[i + 1]
      if (q) slab(ctx.roof, [w.at(...p, 0.2), w.at(...q, 0.2), w.at(...q, -0.6), w.at(...p, -0.6)], COPPER)
    })
    arched({ ...c, near: false }, ahead(w, 0.14), u, 29.5, 0.6, 0.5, { boards: RENDER })
    if (near) ctx.plaster.box(w, u - 0.62, u + 0.62, 29.1, 29.22, 0.14, 0.22, RENDER)
    pipe(c, w, u + way * 0.72, base, 30.4, 0.04)
  }
}
const ahead = (w, depth) => ({ ...w, raw: { ...w.raw, at: (s, y, d = 0) => w.raw.at(s, y, d + depth) } })

const square = (hx, hz, y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [X + a * hx, y, Z + b * hz])

export function tower(c) {
  const { ctx } = c
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
  corners.forEach((p, i) => face(c, wallOf(corners[(i + 1) % 4], p)))
  const cover = ctx.roof.surface
  // Snow slides off the steep tent.
  ctx.roof.surface = surfaceValue(ROOF.slick, 0.4)
  loft(ctx.roof, [square(X - x0 - 0.2, Z - z0 - 0.2, eave - 0.1), square(1.25, 1.25, tent)], COPPER)
  ctx.roof.surface = cover
  loft(ctx.metal, [square(1.2, 1.2, tent - 0.1), square(1.42, 1.42, tent + 0.05), square(1.42, 1.42, tent + 0.3), square(0.9, 0.9, tent + 0.36)], COPPER)
  dome(c, [X, Z], { foot: tent + 0.2, top: 43.3, r: 1.55, cross: 3.2, colour: COPPER })
  for (const [x, z] of [[X, z0 + 1], [X, z1 - 1], [x0 + 1, Z], [x1 - 1, Z]]) dome(c, [x, z], { foot: gable - 0.4, top: 37, r: 0.98, cross: 1.9, colour: NEW_COPPER })
  // Two chimneys stand between the tower and the roofs of the arms.
  for (const z of [z0 - 1.2, z1 + 1.2]) {
    const w = wallOf([360.5, z + 0.4], [361.5, z + 0.4])
    ctx.metal.box(w, 0, 1, base, 27.5, -0.8, 0, ZINC, { back: true })
  }
}
