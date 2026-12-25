import { rgb } from '../../geo/MeshBuilder.js'
import { inside } from '../../geo/polygon.js'
import { SNOW } from '../../city/building.js'
import { wallOf } from '../../city/facade.js'

// The way in from Uueturu street. The ground model has a level place in front of these doors, 1.3 m above the street, and a
// steep slope beside it. The steps and the slabs of stone lie on these heights. Their form is a guess, see GUESSES.md.

/** Along the edge of the roof: the steps lie between two columns, and the slope goes on towards Küüni street. */
const [S0, S1, SLOPE] = [20.2, 27, 7]
/** The upper step, in metres in front of the roof edge, and the height of the level place before the doors as a scene height. */
const [EDGE, TOP] = [-0.4, 0.36]
const [COUNT, TREAD] = [8, 0.34]
const FOOT = EDGE + (COUNT - 1) * TREAD
/** The part of the pavement below the roof that the level place covers. */
export const PORCH = [S0, S1]

const STONE = rgb('#c9c6bf')
const RISER = rgb('#a19d96')
const SLAB = rgb('#bdb8ae')
const RAIL = rgb('#aeb4b8')

const footOf = (side, ground) => Math.min(...[S0, (S0 + S1) / 2, S1].map((s) => {
  const [x, , z] = side.at(s, 0, FOOT)
  return ground(x, z)
}))
/** The height of the step `k`. Step 0 is the level place. */
const heightOf = (k, foot) => TOP - (k * (TOP - foot)) / COUNT

/** The level place and the steps, to walk on. `roof` is the outline of the roof with Uueturu street at its first side. */
export function porchFloors(roof, ground) {
  const side = wallOf(roof, 0)
  const [x0, , z0] = side.at(0, 0)
  const foot = footOf(side, ground)
  const ring = [[S0, -5.2], [S1, -5.2], [S1, FOOT], [S0, FOOT]].map(([s, d]) => side.at(s, 0, d)).map(([x, , z]) => [x, z])
  return [{
    covers: (x, z) => inside(ring, x, z),
    height: (x, z) => heightOf(Math.max(0, Math.ceil(((x - x0) * side.n[0] + (z - z0) * side.n[1] - EDGE) / TREAD)), foot),
  }]
}

export function drawPorch(ctx, side, { ground, terrain, far }) {
  const foot = footOf(side, ground)
  const n = [side.n[0], 0, side.n[1]]
  const flat = (builder, s0, s1, d0, d1, y, colour) => builder.poly([[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => side.at(s, y, d)), [0, 1, 0], colour)
  // From far away the steps are one slope.
  if (far) {
    flat(ctx.plaster, S0, S1, -5, EDGE, TOP, STONE)
    ctx.plaster.poly([[S0, FOOT, foot], [S1, FOOT, foot], [S1, EDGE, TOP], [S0, EDGE, TOP]].map(([s, d, y]) => side.at(s, y, d)), [n[0] * 0.5, 0.85, n[2] * 0.5], STONE)
  } else for (let k = 0; k < COUNT; k++) {
    const y = heightOf(k, foot)
    const d = EDGE + k * TREAD
    flat(ctx.plaster, S0, S1, k ? d - TREAD : -5, d, y, STONE)
    ctx.plaster.poly([[S0, y - 0.35], [S1, y - 0.35], [S1, y], [S0, y]].map(([s, h]) => side.at(s, h, d)), n, RISER)
    // The roof keeps the upper steps free, and people keep the middle of the lower ones free.
    if (k > 2) for (const [a, b] of [[S0, S0 + 0.5], [S1 - 0.45, S1]]) flat(ctx.snow, a, b, d - TREAD, d - 0.05, y + 0.04, SNOW)
  }
  // The ends of the steps, down to the ground beside them.
  if (!far) for (const [s, way] of [[S0, -1], [S1, 1]]) {
    const profile = [[-5, TOP - 1.9], [FOOT, foot - 0.4], ...Array.from({ length: COUNT }, (_, i) => COUNT - 1 - i).flatMap((k) => [[EDGE + k * TREAD, heightOf(k, foot)], [k ? EDGE + (k - 1) * TREAD : -5, heightOf(k, foot)]])]
    ctx.plaster.concave(profile.map(([d, y]) => side.at(s, y, d)), [side.r[0] * way, 0, side.r[1] * way], RISER)
  }
  for (const s of [S0 + 0.15, (S0 + S1) / 2, S1 - 0.15]) rail(ctx, side, s, foot, far)
  // The lamps in the roof are 15 m above the steps, so these need a light of their own.
  for (const s of [S0 - 5, (S0 + S1) / 2]) ctx.field.add(...side.at(s, TOP + 2.6, FOOT - 0.6), '#ffe2bd', 12, 10)
  slope(ctx, side, terrain, far)
}

/** A handrail down the steps. It is also an obstacle, so nobody walks through it. */
function rail(ctx, side, s, foot, far) {
  const ends = [[EDGE - 0.2, TOP], [FOOT, foot + (TOP - foot) / COUNT]]
  const [[d0, y0], [d1, y1]] = ends
  const [a, b] = ends.map(([d]) => side.at(s, 0, d))
  ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.04 })
  if (far) return
  for (const h of [0.5, 0.95]) for (const [across, way] of [[-0.025, -1], [0.025, 1]]) {
    ctx.metal.poly([side.at(s + across, y0 + h, d0), side.at(s + across, y1 + h, d1), side.at(s + across, y1 + h + 0.05, d1), side.at(s + across, y0 + h + 0.05, d0)], [side.r[0] * way, 0, side.r[1] * way], RAIL)
  }
  ctx.metal.poly([side.at(s - 0.025, y0 + 1, d0), side.at(s + 0.025, y0 + 1, d0), side.at(s + 0.025, y1 + 1, d1), side.at(s - 0.025, y1 + 1, d1)], [0, 1, 0], RAIL)
  for (const [d, y] of ends) ctx.metal.box(side, s - 0.025, s + 0.025, y - 0.05, y + 1, d - 0.05, d, RAIL, { back: true })
}

/** Slabs of stone on the slope beside the steps. Small pieces follow the ground, so no snow shows through them. */
function slope(ctx, side, terrain, far) {
  const [along, out] = far ? [4, 1] : [0.66, 0.34]
  const [d0, d1] = [EDGE, FOOT]
  const [columns, rows] = [Math.round((S0 - SLOPE) / along), Math.round((d1 - d0) / out)]
  const at = (i, k) => {
    const [x, , z] = side.at(SLOPE + ((S0 - SLOPE) * i) / columns, 0, d0 + ((d1 - d0) * k) / rows)
    return [x, terrain.surface(x, z) + (far ? 0.2 : 0.1), z]
  }
  for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) {
    // Two rows of the mesh are one slab, and the slabs of the next row are moved by a half.
    const row = Math.floor(k / 2)
    const tone = 0.86 + (((Math.floor((i + (row % 2)) / 2) * 7 + row * 5) % 9) / 9) * 0.26
    ctx.plaster.poly([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], [side.n[0] * 0.3, 0.95, side.n[1] * 0.3], SLAB.map((c) => c * tone))
  }
}
