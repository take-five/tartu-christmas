import { SNOW } from '../../city/building.js'
import { loft } from '../masonry.js'
import { pierced } from '../parts/pierced.js'
import { ARMS, FOOT, TOWER } from './plan.js'
import { LIGHT, NEW_COPPER, STONE, WHITE, arched, dome, frieze, pipe, plaster, slab, wallOf } from './parts.js'

const { x0, x1, eave, ridge } = ARMS
const M = (x0 + x1) / 2
/** The edge of the gable, hollow on both sides, up to the foot of the dome. */
const GABLE = [[5.45, eave + 0.02], [3.7, 25.45], [2.4, 26.2], [1.5, 27], [0.95, 27.75]]

/** Two windows close together, with a round pillar between them. */
function twin(c, w, u, y) {
  const { ctx, near } = c
  for (const e of [-0.72, 0.72]) arched(c, w, u + e, y, 0.95, 2.35, { edge: 0.2 })
  ctx.plaster.box(w, u - 1.65, u + 1.65, y - 0.2, y - 0.03, 0, 0.24, LIGHT, { topColour: SNOW })
  for (const [a, b, h] of near ? [[y, y + 0.7, 0.17], [y + 0.7, y + 1.5, 0.12], [y + 1.5, y + 1.7, 0.2], [y + 1.7, y + 2.35, 0.13]] : []) ctx.plaster.box(w, u - h, u + h, a, b, 0.16, 0.18 + h, LIGHT)
}

/** Stone below the first cornice, with small windows of the lower church. */
function lower(c, w, places) {
  plaster(c, w, 0, w.length, FOOT, 14.5, STONE, 0.06)
  c.ctx.plaster.box(w, 0, w.length, 14.5, 14.62, 0, 0.12, LIGHT, { topColour: SNOW })
  for (const u of places) arched(c, { ...w, raw: { ...w.raw, at: (s, y, d = 0) => w.raw.at(s, y, d + 0.06) } }, u, 12.3, 0.85, 1.1)
}

/** One arm. `k` is -1 for the north and 1 for the south. */
function arm(c, k) {
  const { ctx, near } = c
  const [end, inner] = k < 0 ? [ARMS.north, TOWER.z0] : [ARMS.south, TOWER.z1]
  const wall = (a, b) => (k < 0 ? wallOf(b, a) : wallOf(a, b))
  const front = wall([x0, end], [x1, end])
  const L = front.length
  const top = [...GABLE.map(([u, y]) => [L / 2 - u, y]), ...GABLE.map(([u, y]) => [L / 2 + u, y]).reverse()]
  pierced(ctx.plaster, front, [[0, FOOT], [L, FOOT], ...[...top].reverse()], WHITE)
  frieze(c, front, 0, L, eave)
  for (const e of [-3, 3]) twin(c, front, L / 2 + e, 18.6)
  arched(c, front, L / 2, 18.6, 1.1, 2.9)
  lower(c, front, [2, L / 2, L - 2])
  for (const u of [0.25, L - 0.25]) pipe(c, front, u, 12, eave - 0.1, 0.16)
  for (const [w, places] of [[wall([x0, inner], [x0, end]), [2.6]], [wall([x1, end], [x1, inner]), [2.1]]]) {
    plaster(c, w, 0, w.length, FOOT, eave, WHITE)
    frieze(c, w, 0, w.length, eave)
    for (const u of places) twin(c, w, k < 0 ? w.length - u : u, 18.6)
    lower(c, w, [])
  }
  // The roof goes up to the ridge and is hollow near the dome.
  const T = eave + 0.06
  for (const x of [x0 - 0.25, x1 + 0.25]) slab(ctx.roof, [[x, T, end + k * 0.2], [x, T, inner], [M, ridge, inner], [M, ridge, end + k * 0.2]], NEW_COPPER)
  top.slice(1).forEach((q, i) => {
    const p = top[i]
    const deep = (y) => -0.15 - Math.max(0, y - eave) * 0.75
    slab(ctx.roof, [front.at(...p, 0.12), front.at(...q, 0.12), front.at(q[0], q[1], deep(q[1])), front.at(p[0], p[1], deep(p[1]))], NEW_COPPER)
  })
  const at = [M, end - k * 1]
  const ring = (h, y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [at[0] + a * h, y, at[1] + (b * k > 0 ? b * 0.92 : b * h)])
  loft(ctx.roof, [ring(3.4, 25.3), ring(2, 26.4), ring(1.2, 27.2), ring(0.9, 27.78)], NEW_COPPER)
  ctx.metal.poly(ring(0.95, 27.79), [0, 1, 0], NEW_COPPER)
  dome(c, at, { foot: 27.6, top: 30.1, r: 1.12, cross: 2.6, colour: NEW_COPPER })
  ctx.field.add(M, 20, end + k * 5, '#ffe0b4', 11, 13)
}

export const arms = (c) => [-1, 1].forEach((k) => arm(c, k))
