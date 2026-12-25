import { SNOW, faceNormal } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { bars, finial, inset, loft } from '../masonry.js'
import { face, plainSeed } from '../parts/building.js'
import { leftToRight } from '../parts/frames.js'
import { bar, steps } from '../parts/span.js'

export const WHITE = rgb('#ece5d6')
export const LIGHT = rgb('#f2ecdf')
/** The bare render of the tower, and the bricks where it is gone. */
export const RENDER = rgb('#b3a184')
export const BRICK = rgb('#9a5a41')
export const STONE = rgb('#bcb5a6')
export const STEP = rgb('#6f6a5c')
/** Copper of the tent, which is some years old, and of the roofs and domes from 2026. */
export const COPPER = rgb('#57443a')
export const NEW_COPPER = rgb('#7c5846')
export const ZINC = rgb('#8798a2')
const GOLD = rgb('#d9a441')
export const IRON = rgb('#23262a')
const FRAME = rgb('#d9d8d0')

export const WORN = surfaceValue(SURFACE.peeling, 0.4)
export const wallOf = leftToRight

/** A slope of a roof, which always looks up. */
export function slab(builder, points, colour) {
  const n = faceNormal(points)
  builder.poly(points, n[1] < 0 ? n.map((v) => -v) : n, colour)
}

/** A window with a round top. `u` is its middle from the left end, and `h` ends where the arch starts. */
export function arched(c, w, u, y, width, h, { rim = LIGHT, light, grille = true, boards, edge = 0.22 } = {}) {
  const { ctx, near, random } = c
  const o = { s: w.length - u, y, w: width, h, kind: 'round' }
  if (boards) inset(ctx, w.raw, o, { fill: boards, builder: ctx.wood, rim, width: edge, near })
  else {
    // The numbers are taken near and far, because the same windows have to be lit.
    const level = light ?? (random() < 0.5 ? random.range(0.35, 0.65) : 0.03)
    inset(ctx, w.raw, o, { light: level, seed: plainSeed(random, false), rim, width: edge, near })
    if (near) bars(ctx, w.raw, o, grille ? IRON : FRAME, 4, Math.round(h / 0.42), 0.035)
  }
}

/** Thin upright ribs below the edge of a roof, as they go around the whole church. */
export function frieze(c, w, u0, u1, top, colour = LIGHT) {
  const { ctx, near } = c
  ctx.plaster.box(w, u0, u1, top - 0.14, top, 0, 0.16, colour)
  ctx.metal.box(w, u0 - 0.1, u1 + 0.1, top, top + 0.09, -0.1, 0.3, ZINC, { topColour: SNOW })
  if (!near) return
  ctx.plaster.box(w, u0, u1, top - 0.86, top - 0.78, 0, 0.07, colour)
  const count = Math.max(1, Math.round((u1 - u0) / 0.36))
  for (const u of steps(u0 + 0.1, u1 - 0.1, count)) ctx.plaster.box(w, u - 0.055, u + 0.055, top - 0.78, top - 0.14, 0, 0.08, colour)
}

export function pipe({ ctx, near }, w, u, y0, y1, d = 0.05) {
  if (near) ctx.metal.box(w, u - 0.055, u + 0.055, y0, y1, d, d + 0.11, ZINC, { back: true })
}

/** Rings of a body around an upright axis, from [radius, height]. */
export const turned = (builder, [x, z], profile, sides, colour) => loft(builder, profile.map(([r, y]) => Array.from({ length: sides }, (_, k) => {
  const a = ((k + 0.5) / sides) * Math.PI * 2
  return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]
})), colour)

const ONION = [[0.66, 0], [0.88, 0.16], [1, 0.5], [0.99, 0.8], [0.84, 1.14], [0.55, 1.45], [0.28, 1.76], [0.13, 2.06], [0.06, 2.3]]
/** A round neck from `foot` to `top` with two collars, an onion dome, and a gilded cross that people see from the street and the altar side. */
export function dome({ ctx, near }, at, { foot, top, r, cross, colour }) {
  const sides = near ? 14 : 7
  const neck = r * 0.6
  turned(ctx.metal, at, [[neck, foot], [neck, top]], sides, colour)
  for (const y of near ? [foot + (top - foot) * 0.42, top - 0.12] : []) turned(ctx.metal, at, [[neck, y - 0.02], [neck * 1.18, y], [neck * 1.18, y + 0.1], [neck, y + 0.14]], sides, colour)
  turned(ctx.metal, at, ONION.map(([q, h]) => [q * r, top + h * r]), sides, colour)
  const [ball, y] = [Math.max(0.12, r * 0.15), top + 2.24 * r]
  if (near) return finial(ctx, at[0], y, at[1], ball, cross, Math.PI / 2)
  const spot = (h, e = 0) => [at[0], y + ball * 2 + h, at[1] + e]
  bar(ctx.metal, spot(-ball * 2), spot(cross), 0.06, GOLD)
  bar(ctx.metal, spot(cross * 0.66, -cross * 0.275), spot(cross * 0.66, cross * 0.275), 0.06, GOLD)
}

/** Plain plaster between two heights, with the look of old paint. */
export const plaster = (c, w, u0, u1, y0, y1, colour = WHITE, d = 0) => face(c.ctx.plaster, w, u0, u1, y0, y1, colour, d)
