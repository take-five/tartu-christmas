import { SNOW } from '../../city/building.js'
import { pierced } from '../parts/pierced.js'
import { ALTAR, APSE, FOOT, TOWER } from './plan.js'
import { LIGHT, STONE, WHITE, ZINC, arched, dome, frieze, plaster, slab, wallOf } from './parts.js'

const { x, z0, z1, eave, high } = ALTAR
const back = TOWER.x1 - 0.2
const T = eave + 0.06

/** The low part with a side chapel on each side of the altar. */
function low(c) {
  const { ctx } = c
  for (const [a, b] of [[[x, z1], [x, z0]], [[back, z1], [x, z1]], [[x, z0], [back, z0]]]) {
    const w = wallOf(a, b)
    plaster(c, w, 0, w.length, FOOT, eave, WHITE)
    plaster(c, w, 0, w.length, FOOT, 14.5, STONE, 0.06)
    ctx.plaster.box(w, 0, w.length, 14.5, 14.62, 0, 0.12, LIGHT, { topColour: SNOW })
    frieze(c, w, 0, w.length, eave)
    for (const u of w.length > 10 ? [2.6, w.length - 2.6] : [w.length / 2]) arched(c, w, u, 17.2, 1, 2.2)
  }
  const [e, H] = [x + 0.25, 23.7]
  for (const [side, inner] of [[z0 - 0.25, high.z0], [z1 + 0.25, high.z1]]) {
    slab(ctx.roof, [[back, T, side], [e, T, side], [high.x, 22.7, inner], [back, H, inner]], ZINC)
    slab(ctx.roof, [[e, T, side], [e, T, inner], [high.x, 22.7, inner]], ZINC)
  }
  slab(ctx.roof, [[e, T, high.z0], [e, T, high.z1], [high.x, 22.7, high.z1], [high.x, 22.7, high.z0]], ZINC)
}

/** The high part behind it, with a stepped gable that carries a dome. */
function tall(c) {
  const { ctx } = c
  const w = wallOf([high.x, high.z1], [high.x, high.z0])
  const [L, m] = [w.length, w.length / 2]
  const outline = [[0, 21.9], [L, 21.9], [L, high.eave], [m + 3.1, high.eave], [m + 0.95, high.gable], [m - 0.95, high.gable], [m - 3.1, high.eave], [0, high.eave]]
  pierced(ctx.plaster, w, outline, WHITE, { d: 0.02 })
  for (const [a, b] of [[0, m - 3.1], [m + 3.1, L]]) frieze(c, w, a, b, high.eave)
  for (const [p, q] of [[outline[3], outline[4]], [outline[4], outline[5]], [outline[5], outline[6]]]) {
    slab(ctx.metal, [w.at(...p, 0.12), w.at(...q, 0.12), w.at(...q, -0.5), w.at(...p, -0.5)], ZINC)
  }
  // The back of the gable stands above the roof.
  pierced(ctx.plaster, w, outline.slice(3, 7), WHITE, { d: -0.45 })
  ctx.plaster.poly(outline.slice(3, 7).map((p) => w.at(...p, -0.46)), [-1, 0, 0], WHITE)
  const mid = (high.z0 + high.z1) / 2
  ctx.plaster.poly([w.at(0, high.eave), w.at(L, high.eave), w.at(m, high.ridge)], [1, 0, 0], WHITE)
  for (const [side, k] of [[high.z0, -1], [high.z1, 1]]) {
    const f = k < 0 ? wallOf([high.x, side], [back, side]) : wallOf([back, side], [high.x, side])
    plaster(c, f, 0, f.length, 21.9, high.eave, WHITE)
    slab(ctx.roof, [[back, high.eave + 0.06, side + k * 0.25], [high.x + 0.1, high.eave + 0.06, side + k * 0.25], [high.x + 0.1, high.ridge, mid], [back, high.ridge, mid]], ZINC)
  }
  dome(c, [high.x - 0.55, mid], { foot: high.gable - 0.3, top: 30.6, r: 1.1, cross: 2.6, colour: ZINC })
}

/** The round end of the altar below half a dome. */
function apse(c) {
  const { ctx, near } = c
  const { at: [cx, cz], r, top } = APSE
  const n = near ? 12 : 6
  const spot = (i, q = r) => { const a = Math.PI / 2 - (i / n) * Math.PI; return [cx + Math.cos(a) * q, cz + Math.sin(a) * q] }
  for (let i = 0; i < n; i++) {
    const w = wallOf(spot(i), spot(i + 1))
    plaster(c, w, 0, w.length, FOOT, eave, WHITE)
    plaster(c, w, 0, w.length, FOOT, 14.5, STONE, 0.06)
    frieze(c, w, 0, w.length, eave)
    const ring = (k, j) => { const a = (k / 5) * (Math.PI / 2); const [x_, z_] = spot(j, (r + 0.25) * Math.cos(a)); return [x_, T + Math.sin(a) * (top - T), z_] }
    for (let k = 0; k < 5; k++) for (const j of i ? i === n - 1 ? [n] : [] : [0]) {
      // The dome goes on as a half barrel to the wall behind it.
      const [p, q] = [ring(k, j), ring(k + 1, j)]
      slab(ctx.roof, [p, q, [high.x, q[1], q[2]], [high.x, p[1], p[2]]], ZINC)
    }
    for (let k = 0; k < 5; k++) slab(ctx.roof, [ring(k, i), ring(k, i + 1), ...(k === 4 ? [] : [ring(k + 1, i + 1)]), ring(k + 1, i)], ZINC)
  }
  for (const t of [0.2, 0.5, 0.8]) {
    const a = Math.PI / 2 - t * Math.PI
    const [p, q] = [[a + 0.2], [a - 0.2]].map(([b]) => [cx + Math.cos(b) * (r + 0.03), cz + Math.sin(b) * (r + 0.03)])
    const w = wallOf(p, q)
    arched(c, w, w.length / 2, 17.2, 0.95, 2.2)
  }
}

export function altar(c) {
  low(c)
  tall(c)
  apse(c)
}
