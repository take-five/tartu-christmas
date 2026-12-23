import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { disc } from '../parts/shapes.js'
import { pane } from '../parts/building.js'
import { CONCRETE, F, RAIL, rail, spot } from './frame.js'
import { LEVEL } from './stage.js'

const WALL = rgb('#cfcabb')
const BLUE = rgb('#2f6f9f')
const DARK = rgb('#39424a')
// The outline is from the map, the heights from the laser scan, and the front from a photo of 2010.
const [U0, U1, T0, T1] = [62.1, 71.5, 29, 39.6]
const ROOF = 15.6

/** Side that looks to the stage, with s along it to the audience. */
const FRONT = { r: F.n, n: [-F.r[0], -F.r[1]], at: (s, y, d = 0) => F.at(U0 - d, y, s) }

/** White house for sound and light beside the raised walkway. */
export function controlHouse(ctx, { ground, far }) {
  const low = Math.min(...[[U0, T0], [76, 23], [76, 45], [U1, T1]].map((p) => ground(...spot(p)))) - 0.5
  // Lower rooms with a terrace on top, at the height of the walkway.
  ctx.plaster.box(F, 61.9, 73.8, low, LEVEL + 0.25, 23, 45.7, CONCRETE, { back: true, topColour: SNOW })
  ctx.plaster.box(F, U0, U1, LEVEL, ROOF, T0, T1, WALL, { back: true, topColour: SNOW })
  ctx.plaster.box(F, 66.8, U1, ROOF - 0.1, 18.3, T0, 33.2, WALL, { back: true, topColour: SNOW })
  ctx.colliders.push({ ring: [[61.7, 23], [73.8, 23], [73.8, 45.7], [61.7, 45.7]].map(spot), y0: -99 })
  for (const [y, h, count] of [[9.8, 1.1, 5], [12.4, 1.8, 3]]) {
    const w = (T1 - T0 - 1) / count
    for (let k = 0; k < count; k++) {
      const s = T0 + 0.5 + (k + 0.5) * w
      if (count > 3 && k % 2) continue
      pane(ctx, FRONT, s - w * 0.42, s + w * 0.42, y, y + h, 0.84, k === 1 && y > 12 ? 0.55 : 0.02, 0.03)
    }
  }
  const board = (s0, s1, y0, y1, colour, d) => ctx.paint.poly([FRONT.at(s0, y0, d), FRONT.at(s1, y0, d), FRONT.at(s1, y1, d), FRONT.at(s0, y1, d)], [FRONT.n[0], 0, FRONT.n[1]], colour)
  board(T0, T1, 11.4, 12.2, BLUE, 0.05)
  // A round tin roof covers the balcony on the roof.
  const arch = { ...FRONT, at: (s, y, d = 0) => FRONT.at(s, y, d - 1.5) }
  disc(ctx.metal, arch, { s: 36.2, y: 15.3, r: 3.4, inner: 3.2, from: 35, to: 145, colour: DARK, parts: far ? 12 : 36 })
  for (let k = 0; k < 8; k++) {
    const at = (i, d) => arch.at(36.2 + 3.4 * Math.cos(((35 + i * 13.75) * Math.PI) / 180), 15.3 + 3.4 * Math.sin(((35 + i * 13.75) * Math.PI) / 180), d)
    ctx.snow.poly([at(k, 0), at(k + 1, 0), at(k + 1, -3.4), at(k, -3.4)], [0, 1, 0], SNOW)
    ctx.metal.poly([at(k, 0), at(k + 1, 0), at(k + 1, -3.4), at(k, -3.4)].map(([x, y, z]) => [x, y - 0.08, z]), [0, -1, 0], DARK)
  }
  for (const s of [33.5, 38.9]) ctx.metal.box(arch, s - 0.08, s + 0.08, ROOF, 17.25, -0.2, 0, DARK, { back: true })
  rail(ctx, [[66.6, T0 + 0.1], [U0 + 0.1, T0 + 0.1], [U0 + 0.1, T1 - 0.1], [U1, T1 - 0.1]], () => ROOF, { colour: RAIL, far })
  ctx.field.add(...FRONT.at(34.3, 11, 2.5), '#ffdba6', 14, 11)
}
