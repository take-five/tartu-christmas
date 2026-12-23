import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt } from '../parts/building.js'
import { bar } from '../parts/span.js'
import { DARK, ROOF, STEEL, WHITE } from './plan.js'

// Centres, sizes and heights are from the 3D building model and the laser scan.
const WHOLE = { at: [702.5, 395.3], r: 16.2, rise: 10.2 }
const HALF = { at: [708.2, 412.7], r: 16, rise: 10.5, cut: [0.956, -0.292] }
const GLOBE = { at: [685.8, 419.2], y: 10, r: 5.6 }
const SILVER = ['#959da2', '#a0a8ad', '#9aa2a7'].map(rgb)

/** Part of a sphere on the roof, with metal sheets that go up to the top. */
function cap(ctx, { at: [x, z], r, rise }, { from = 0, turn = Math.PI * 2, sheets, rings, stop = 0 }) {
  const R = (r * r + rise * rise) / (2 * rise)
  const y = (d) => ROOF - 0.05 + Math.sqrt(R * R - d * d) - (R - rise)
  const point = (a, d) => [x + Math.cos(a) * d, y(d), z + Math.sin(a) * d]
  const middle = [x, ROOF + rise - R, z]
  for (let i = 0; i < sheets; i++) for (let k = 0; k < rings; k++) {
    const [a, b] = [from + (turn * i) / sheets, from + (turn * (i + 1)) / sheets]
    const [p, q] = [r + ((stop - r) * k) / rings, r + ((stop - r) * (k + 1)) / rings]
    const corners = [point(a, p), point(b, p), point(b, q), point(a, q)]
    const c = point((a + b) / 2, (p + q) / 2).map((v, j) => (v - middle[j]) / R)
    ctx.metal.poly(corners, c, SILVER[i % 2])
  }
  return point
}

/** The whole dome has a round lantern with a wide rim on top. */
export function wholeDome(ctx, far) {
  const { at: [x, z], r, rise } = WHOLE
  const sides = far ? 12 : 32
  cap(ctx, WHOLE, { sheets: far ? 24 : 72, rings: far ? 4 : 9, stop: 3 })
  const y = ROOF + rise - 0.6
  columnAt(ctx.metal, [x, y, z], y + 1.5, 3.1, DARK, sides)
  const at = (k, d, h) => [x + Math.cos((k / sides) * 2 * Math.PI) * d, h, z + Math.sin((k / sides) * 2 * Math.PI) * d]
  for (let k = 0; k < sides; k++) {
    ctx.snow.poly([at(k, 4.7, y + 1.75), at(k + 1, 4.7, y + 1.75), [x, y + 2.1, z]], [0, 1, 0], SNOW)
    ctx.metal.poly([at(k, 4.7, y + 1.45), at(k + 1, 4.7, y + 1.45), [x, y + 1.45, z]], [0, -1, 0], STEEL)
    const a = ((k + 0.5) / sides) * 2 * Math.PI
    ctx.metal.poly([at(k, 4.7, y + 1.45), at(k + 1, 4.7, y + 1.45), at(k + 1, 4.7, y + 1.75), at(k, 4.7, y + 1.75)], [Math.cos(a), 0, Math.sin(a)], STEEL)
  }
  return r
}

/** The other dome is cut through its middle, and the upright side looks at the first one. */
export function halfDome(ctx, far) {
  const [dx, dz] = HALF.cut
  const [sheets, rings] = [far ? 12 : 36, far ? 4 : 9]
  const from = Math.atan2(dz, dx)
  const point = cap(ctx, HALF, { from, turn: Math.PI, sheets, rings })
  const [n, tone] = [[dz, 0, -dx], rgb('#5d656b')]
  const parts = far ? 10 : 30
  for (let k = 0; k < parts; k++) {
    const [a, b] = [k, k + 1].map((i) => HALF.r * (1 - (2 * i) / parts))
    const top = (d) => point(d < 0 ? from + Math.PI : from, Math.abs(d))
    const foot = ([px, , pz]) => [px, ROOF - 0.05, pz]
    ctx.metal.poly([foot(top(a)), foot(top(b)), top(b), top(a)], n, k % 2 ? tone : SILVER[0].map((v) => v * 0.45))
  }
  // Wind vane on the cut.
  const [x, z] = HALF.at
  const y = ROOF + HALF.rise
  if (far) return
  bar(ctx.metal, [x, y - 0.2, z], [x, y + 4, z], 0.05, STEEL)
  for (const [h, w, turn] of [[1.6, 1.1, 0.4], [2.4, 0.9, 1.7], [3.2, 0.7, 2.6]]) bar(ctx.metal, [x - Math.cos(turn) * w, y + h, z - Math.sin(turn) * w], [x + Math.cos(turn) * w, y + h, z + Math.sin(turn) * w], 0.05, STEEL)
}

/** The planetarium: a ball of diamond plates on short columns. */
export function globe(ctx, far) {
  const { at: [x, z], y, r } = GLOBE
  const [rows, around] = far ? [8, 12] : [14, 22]
  const at = (i, j) => {
    const [a, b] = [(Math.PI * i) / rows, (2 * Math.PI * j) / around]
    return [x + Math.sin(a) * Math.cos(b) * r, y + Math.cos(a) * r, z + Math.sin(a) * Math.sin(b) * r]
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < around; j++) {
    const s = j + (i % 2) / 2
    const middle = at(Math.max(0.35, i), s)
    const n = middle.map((v, k) => (v - [x, y, z][k]) / r)
    const plate = i ? [at(i - 1, s), at(i, s + 0.5), at(i + 1, s), at(i, s - 0.5)] : [at(0, 0), at(1, s + 0.5), at(1, s - 0.5)]
    const colour = SILVER[(i * 5 + j * 2) % 3]
    // Two triangles lie closer to the ball than one bent plate.
    if (i) for (const half of [[plate[0], plate[1], plate[3]], [plate[2], plate[1], plate[3]]]) ctx.metal.poly(half, n, colour)
    else ctx.metal.poly(plate, n, colour)
  }
  // The last row leaves an open star at the lowest point.
  for (let j = 0; j < around; j++) ctx.metal.poly([at(rows, 0), at(rows - 1, j + ((rows - 1) % 2) / 2 + 0.5), at(rows - 1, j + ((rows - 1) % 2) / 2 - 0.5)], [0, -1, 0], SILVER[0])
  for (const a of [0.6, 2.2, 3.8, 5.3]) columnAt(ctx.plaster, [x + Math.cos(a) * 3.2, ROOF - 0.1, z + Math.sin(a) * 3.2], y - 4, 0.38, WHITE, far ? 5 : 12)
  ctx.field.add(x - 9, ROOF + 0.5, z + 8, '#dfe6ff', 22, 17)
}
