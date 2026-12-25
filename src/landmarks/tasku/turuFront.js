import { MALL } from '../../city/facade/shopKinds.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { curtain, face } from '../parts/building.js'
import { fairyLights } from './fairyLights.js'
import { clothPoster, posterLamp, shopNames, windowNames } from './names.js'
import { bar } from './parts.js'
import { BLOCK, CANOPY, PANELS_END, ROOF, TERRACE } from './plan.js'
import { HEAD, foot, shopWindows } from './shopWindows.js'

// The side to Turu street, from an evening photo of 2026. The place of its camera was calculated from the corners
// of the building in the survey data, and the sizes of the panels, windows, names and lamps come from there.
const PANEL = { width: 3.92, height: 2.4, d: 0.22 }
const [LIGHT, NAME_FIELD] = [rgb('#b8955f'), rgb('#785b4c')]
/** The panels from here to the end of the wall are darker and carry the names. */
const FIELD_FROM = 3
const JOINT = rgb('#33281f')
const STONE = rgb('#9a8570')
export const DARK_FRAME = rgb('#2b2d33')
const DARK = rgb('#1d1f24')
const STEEL = rgb('#8b8c8f')
const TRUSS = rgb('#3a3c42')
const NIGHT_GLASS = [0.008, 0.01, 0.018]
const STAIRS = [0.62, 0.44, 0.17]
const SPOT = [2.6, 2.6, 2.4]

/** Dark glass with few lit rooms, for every wall above the panels. */
export const darkGlass = (ctx, wall, options) => curtain(ctx, wall, { spandrel: 0.42, bay: 1.96, lit: 0.16, levels: [0.35, 0.75], run: 4, colour: DARK_FRAME, sky: NIGHT_GLASS, behind: 'office', ...options })

/** Stone panels with thin joints. Each one has a slightly different tone. */
export function panels(ctx, wall, { s0, s1, base, from = CANOPY.top - 0.2, top = TERRACE, field = Infinity, far }) {
  const { width, height, d } = PANEL
  const up = [...Array(5)].map((_, k) => Math.min(top, from + 0.05 + k * height)).filter((y, k, all) => k === 0 || y > all[k - 1])
  up[up.length - 1] = top
  ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.3)
  for (let s = s0, i = 0; s < s1 - 0.01; s += width, i++) {
    const end = Math.min(s1, s + width)
    for (let k = 1; k < up.length; k++) {
      const tone = 0.93 + 0.14 * ((i * 0.618 + k * 0.37) % 1)
      face(ctx.plaster, wall, s, end, base + up[k - 1], base + up[k], (i >= field ? NAME_FIELD : LIGHT).map((v) => v * tone), d)
    }
  }
  ctx.plaster.surface = 0
  if (!far) {
    for (let s = s0 + width; s < s1 - 0.1; s += width) face(ctx.paint, wall, s - 0.02, s + 0.02, base + up[0], base + top, JOINT, d + 0.008)
    for (const y of up.slice(1, -1)) face(ctx.paint, wall, s0, s1, base + y - 0.02, base + y + 0.02, JOINT, d + 0.008)
  }
  for (const [s, sign] of [[s0, -1], [s1, 1]]) ctx.plaster.poly([wall.at(s, base + up[0], -0.3), wall.at(s, base + up[0], d), wall.at(s, base + top, d), wall.at(s, base + top, -0.3)], [wall.r[0] * sign, 0, wall.r[1] * sign], NAME_FIELD)
  ctx.metal.box(wall, s0, s1, base + top, base + top + 0.12, -0.3, d + 0.06, DARK, { back: true })
  ctx.snow.box(wall, s0, s1, base + top + 0.12, base + top + 0.17, -0.28, d + 0.03, SNOW)
}

/** Flat dark roof above the pavement, with small round lamps below it. */
export function canopy(ctx, wall, { s0, s1, base, far, random }) {
  const { low, top, reach } = CANOPY
  ctx.metal.box(wall, s0, s1, base + low, base + top, 0, reach, DARK)
  ctx.snow.box(wall, s0 + 0.05, s1 - 0.05, base + top, base + top + 0.06, 0.2, reach - 0.06, SNOW)
  const down = [0, -1, 0]
  for (let s = s0 + 1; s < s1 && !far; s += 1.96) {
    const spot = [...Array(8)].map((_, k) => wall.at(s + Math.cos((k * Math.PI) / 4) * 0.09, base + low - 0.01, reach * 0.55 + Math.sin((k * Math.PI) / 4) * 0.09))
    ctx.glow.poly(spot, down, SPOT)
  }
  for (let s = s0 + 4; s < s1; s += 9) ctx.field.add(...wall.at(s, base + low - 0.35, reach + 0.3), '#e4ecff', 7, 11)
  fairyLights(ctx, wall, { s0: s0 + 0.05, s1: s1 - 0.05, y: base + top + 0.02, d: reach + 0.02, random })
}

/** The whole front. `wall` runs from Soola street to the concrete frame. */
export function turuFront(ctx, wall, { base, low, far, random }) {
  const L = wall.length
  foot(ctx, wall, 0, L, low, base, STONE)
  shopWindows(ctx, wall, { base, far })
  if (!far) windowNames(ctx, wall, { base, d: -0.12 })
  face(ctx.metal, wall, 0, L, base + HEAD, base + CANOPY.low + 0.3, DARK)
  canopy(ctx, wall, { s0: -0.02, s1: L - 0.1, base, far, random })

  panels(ctx, wall, { s0: 0, s1: PANELS_END, base, field: FIELD_FROM, far })
  fairyLights(ctx, wall, { s0: 0, s1: PANELS_END, y: base + TERRACE + 0.14, d: PANEL.d + 0.08, drop: 0.5, random })
  shopNames(ctx, wall, { base, d: PANEL.d, far })
  clothPoster(ctx, wall, { s0: 4.55, s1: 9.65, y0: base + 4.15, y1: base + 9.75, d: PANEL.d + 0.07, far })
  posterLamp(ctx, wall, { s0: 4.6, s1: 9.7, y: base + 10.35, d: PANEL.d, steel: STEEL, far })
  // Rods hold the canopy at every second joint.
  for (let s = PANEL.width; s < PANELS_END; s += PANEL.width * 2) bar(ctx.metal, wall.at(s, base + 5.95, PANEL.d), wall.at(s, base + CANOPY.top, CANOPY.reach - 0.12), 0.07, STEEL)
  ctx.field.add(...wall.at(7.1, base + 9.9, 1.6), '#ffe9c0', 13, 9)
  for (const s of [17, 26, 35]) ctx.field.add(...wall.at(s, base + 8.6, 3), '#f3e4e4', 7, 10)

  // Dark glass that comes down to the canopy, and shop windows with little light below it.
  curtain(ctx, wall, { s0: PANELS_END, s1: L, y0: base + 0.34, y1: base + HEAD, floors: 1, spandrel: 0, bay: 1.96, random, lit: 0.45, levels: [0.4, 0.9], run: 4, colour: DARK_FRAME, far, behind: MALL })
  darkGlass(ctx, wall, { s0: PANELS_END, s1: L, y0: base + CANOPY.top, y1: base + ROOF - 0.5, floors: 5, random, far })
  stairwell()

  /** Lit landings beside the frame. The flight of stairs cuts off the upper corner of two of them. */
  function stairwell() {
    const [s0, s1] = [L - 3.2, L - 0.15]
    const n = [wall.n[0], 0, wall.n[1]]
    const fill = (points, colour, d) => ctx.glow.poly(points.map(([s, y]) => wall.at(s, base + y, d)), n, colour)
    for (const [y0, y1, flight] of [[8.1, 9.9], [13.1, 15.3], [16.7, 19.2, true], [20.4, 22.7, true]]) {
      fill([[s0, y0], [s1, y0], [s1, y1], [s0, y1]], STAIRS, 0.06)
      if (flight) fill([[s1, y0 + 0.3], [s1, y1], [s0, y1], [s0, y1 - 0.35]], NIGHT_GLASS, 0.075)
      else fill([[s0, y0], [s1, y0], [s1, y0 + 0.5], [s0, y0 + 0.9]], [0.2, 0.13, 0.05], 0.075)
      if (!far) for (const s of [s0, (s0 + s1) / 2, s1]) ctx.metal.box(wall, s - 0.04, s + 0.04, base + y0, base + y1, 0.05, 0.13, DARK_FRAME)
    }
  }
}

/** Steel truss that rises from the terrace over the roof, in front of the slanted glass. `wall` runs towards the frame. */
export function truss(ctx, wall, { base, far }) {
  const d = 0.35
  // Along the slanted wall: its low mast, its high mast and the end of the brace on the roof.
  const [near, high, mast] = [3.1, 8.25, 15.4]
  const at = (s, y, e = 0) => wall.at(s, base + y, d + e)
  for (const [s, top] of [[mast, 27], [high, 29.4]]) {
    if (far) {
      bar(ctx.metal, at(s, TERRACE), at(s, top), 0.3, TRUSS)
      continue
    }
    for (const e of [-0.17, 0.17]) bar(ctx.metal, at(s + e, TERRACE), at(s + e, top), 0.08, e < 0 ? STEEL : TRUSS)
    // The two rails of the mast are joined by short plates above the roof.
    for (let y = ROOF - 0.6; y < top; y += 0.55) ctx.metal.box(wall, s - 0.17, s + 0.17, base + y, base + y + 0.22, d - 0.03, d + 0.03, TRUSS, { back: true })
  }
  for (const [a, b] of [[[mast, 27], [high, 29.4]], [[high, 29.4], [near, ROOF - 0.3]], [[mast, 27], [10.7, ROOF - 0.3]]]) {
    for (const e of far ? [0] : [-0.16, 0.16]) bar(ctx.metal, at(a[0], a[1] + e), at(b[0], b[1] + e), far ? 0.3 : 0.09, TRUSS)
    if (far) continue
    const count = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.8)
    for (let k = 0; k < count; k++) {
      const p = (t, e) => at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + e)
      bar(ctx.metal, p(k / count, k % 2 ? 0.16 : -0.16), p((k + 1) / count, k % 2 ? -0.16 : 0.16), 0.05, TRUSS)
    }
  }
}

/** Side of the concrete frame that people on the pavement of Turu street see: a pier, and a strip of dark glass at the corner. */
export function frameSide(ctx, wall, { base }) {
  face(ctx.glow, wall, 0.05, 0.75, base + CANOPY.top, base + BLOCK + 3.7, NIGHT_GLASS, 0.02)
  for (const [y0, y1] of [[8.1, 9.9], [13.1, 15.3], [16.7, 18.2], [20.4, 21.8]]) face(ctx.glow, wall, 0.1, 0.7, base + y0, base + y1, STAIRS.map((v) => v * 0.8), 0.03)
}

