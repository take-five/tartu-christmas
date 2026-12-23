import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rng } from '../../random.js'
import { face, pane, plainSeed, punched, roomLights } from '../parts/building.js'
import { lettering, widthOf } from '../parts/lettering.js'
import { bar } from '../parts/span.js'
import { BLACK, BRICK, F, FOOT, FRAME, LIGHT_FRAME, PARTS, GABLES, SHOPS, TIN, YELLOW } from './plan.js'

/** A room without curtains, for shops and offices. */
export const OPEN = plainSeed(rng(5), true)

export function brickFace(ctx, wall, s0, s1, y0, y1, colour = BRICK) {
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
  face(ctx.plaster, wall, s0, s1, y0, y1, colour)
  ctx.plaster.surface = 0
}

/** Brick wall with a band of windows on each floor. `rows` holds the lower edge and the height of each band. */
export function bands(ctx, wall, { s0, s1, y0, y1, rows, random, lit = 0.4, levels = [0.3, 0.9], frame = LIGHT_FRAME, colour, bay = 1.5, coolers, far }) {
  brickFace(ctx, wall, s0, s1, y0, y1, colour)
  const [a, b] = [s0 + 0.5, s1 - 0.5]
  const count = Math.max(1, Math.round((b - a) / bay))
  const w = (b - a) / count
  for (const [y, h] of rows) {
    roomLights(count, { random, lit, levels, run: 5, drapes: false }).forEach(({ seed, level }, k) => pane(ctx, wall, a + k * w, a + (k + 1) * w, y, y + h, seed, level, 0.03))
    if (far) continue
    for (const [p, q] of [[y - 0.09, y], [y + h, y + h + 0.09], [y + h * 0.36, y + h * 0.36 + 0.06]]) ctx.metal.box(wall, a, b, p, q, 0.02, 0.1, frame)
    for (let k = 0; k <= count; k++) ctx.metal.box(wall, a + k * w - 0.04, a + k * w + 0.04, y, y + h, 0.02, 0.1, frame)
    if (coolers) for (let k = 0; k < count; k += 2) ctx.metal.box(wall, a + k * w + 0.3, a + k * w + 1.1, y - 0.85, y - 0.25, 0.05, 0.4, LIGHT_FRAME)
  }
}

/** Old yellow plaster with rows of large windows. */
export function plastered(ctx, wall, { s0, s1, y0, y1, floors, random, far, lit = 0.35, bay = 2.9, frame = FRAME, colour = YELLOW, width = 1.7, height = 1.9 }) {
  punched(ctx, wall, { s0, s1, y0, y1, floors, bay, width, height, sill: 0.55, random, lit, levels: [0.3, 0.9], run: 3, colour, frame, far })
  if (far) return
  const n = Math.floor((s1 - s0) / bay)
  if (n < 1) return
  const step = (s1 - s0) / n
  for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) {
    const [m, y] = [s0 + (k + 0.5) * step, y0 + ((y1 - y0) * f) / floors + 0.55]
    ctx.paint.box(wall, m - 0.03, m + 0.03, y, y + height, 0.02, 0.07, frame)
    ctx.paint.box(wall, m - width / 2, m + width / 2, y + height * 0.62, y + height * 0.62 + 0.05, 0.02, 0.07, frame)
  }
}

/** Black ground floor. `signs` are [middle, text, height]. The names are of places in the house, and their positions on the band are a guess. */
export function shops(ctx, wall, { s0, s1, random, far, signs = [], top = SHOPS, bay = 3.4 }) {
  face(ctx.plaster, wall, s0, s1, FOOT, top, BLACK)
  const count = Math.max(1, Math.round((s1 - s0) / bay))
  const w = (s1 - s0) / count
  for (let k = 0; k < count; k++) {
    const [a, b, door] = [s0 + (k + 0.16) * w, s0 + (k + 0.84) * w, k % 3 === 1]
    const level = random() < 0.65 ? random.range(0.5, 1) : 0.03
    const y0 = door ? 19.9 : 20.4
    pane(ctx, wall, a, b, y0, 22.3, plainSeed(random, k % 3 === 2), level, 0.03)
    if (level > 0.1) ctx.field.add(...wall.at((a + b) / 2, 21, 1.2), '#ffd29a', 7, 5)
    if (far) continue
    for (const s of [a, (a + b) / 2, b]) ctx.metal.box(wall, s - 0.04, s + 0.04, y0, 22.3, 0.02, 0.09, FRAME)
  }
  for (const [s, text, height] of signs) lettering(ctx.glow, wall, text, { s, y: 22.55, height, width: widthOf(text) * height * 0.9, weight: 0.17, d: 0.03, depth: 0.04, colour: [0.95, 0.9, 0.8], sides: false })
}

const lid = (ctx, [u0, u1, v0, v1, y]) => {
  ctx.snow.poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => F.at(u, y, v)), [0, 1, 0], SNOW)
}

/** Flat roofs with a dark tin edge, and the wings with a ridge. */
export function roofs(ctx, far) {
  for (const part of Object.values(PARTS)) {
    lid(ctx, part)
    if (far) continue
    const [u0, u1, v0, v1, y] = part
    for (const [a, b] of [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]]) bar(ctx.metal, F.at(a[0], y, a[1]), F.at(b[0], y, b[1]), 0.12, TIN)
  }
  for (const { box: [u0, u1, v0, v1], eaves, ridge, along } of Object.values(GABLES)) {
    const O = 0.5
    const at = along === 'u' ? (s, c, y) => F.at(s, y, c) : (s, c, y) => F.at(c, y, s)
    const [s0, s1, c0, c1] = along === 'u' ? [u0, u1, v0, v1] : [v0, v1, u0, u1]
    const m = (c0 + c1) / 2
    const slope = (ridge - eaves) / (m - c0)
    for (const [c, sign] of [[c0 - O, -1], [c1 + O, 1]]) {
      const across = along === 'u' ? F.n : F.r
      const n = [across[0] * sign * slope, 1, across[1] * sign * slope].map((v) => v / Math.hypot(1, slope))
      const low = eaves - slope * O
      ctx.snow.poly([at(s0, c, low), at(s1, c, low), at(s1, m, ridge), at(s0, m, ridge)], n, SNOW)
      ctx.metal.poly([at(s0, c, low - 0.12), at(s1, c, low - 0.12), at(s1, m, ridge - 0.12), at(s0, m, ridge - 0.12)], n.map((v) => -v), TIN)
      bar(ctx.metal, at(s0, c, low - 0.06), at(s1, c, low - 0.06), 0.09, TIN)
    }
    for (const [s, sign] of [[s0, -1], [s1, 1]]) {
      const way = (along === 'u' ? F.r : F.n).map((v) => v * sign)
      ctx.plaster.poly([at(s, c0, eaves), at(s, c1, eaves), at(s, m, ridge)], [way[0], 0, way[1]], YELLOW)
    }
  }
}
