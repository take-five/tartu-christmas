// Parts of the plinths. `m` is the place of a monument from memorials.js: s goes to the right of a person
// who looks at its front, and t goes away from this person.
import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { addFigure } from '../../statues/addFigure.js'
import { lid, ngon, skirt, wound } from '../classic.js'
import { place } from '../figures.js'
import { lettering } from '../parts/lettering.js'

export const PATINA = rgb('#93ada1')
export const DARK = rgb('#75847c')
export const BROWN = rgb('#85796a')
export const BLACK = rgb('#50535a')
export const RED = rgb('#b38c7d')
export const DEEP_RED = rgb('#7d4a40')
export const GREY = rgb('#aaa296')
export const PALE = rgb('#cfcac0')
export const SLATE = rgb('#84837f')
export const IRON = rgb('#25272a')
export const SNOW = rgb('#c9d2e0')
const CUT = rgb('#4a4642')

/** Square block, optionally narrower at the top. */
export function tier({ ctx, f, base }, half, [y0, y1], colour, { top = half, snow = false, deep = 1, builder = ctx.plaster, s = 0, t = 0 } = {}) {
  const ring = (h) => wound(f.ring(s - h, s + h, t - h * deep, t + h * deep))
  skirt(builder, ring(half), base + y0, ring(top), base + y1, colour)
  lid(snow ? ctx.snow : builder, ring(top), base + y1 + (snow ? 0.03 : 0), snow ? SNOW : colour)
  // A cap is wider than the part below it, and a person sees it from below.
  if (y0 > 1) lid(builder, ring(half), base + y0, colour, -1)
}

/** Round plate or pillar. */
export function round({ ctx, f, base, near }, r, [y0, y1], colour, { snow = false, s = 0, t = 0, n = near ? 36 : 12, builder = ctx.plaster } = {}) {
  const ring = ngon(f.point(s, t), r, n)
  skirt(builder, ring, base + y0, ring, base + y1, colour)
  lid(snow ? ctx.snow : builder, ring, base + y1 + (snow ? 0.03 : 0), snow ? SNOW : colour)
}

/** Upright slab with any outline of [s, y] points, from t0 to t1. */
export function slab({ ctx, f }, outline, [t0, t1], colour, builder = ctx.plaster) {
  const flip = ([a, b]) => [-a, -b]
  const [front, back] = [f.south(t0), f.north(t1)]
  builder.concave(outline.map(([s, y]) => front.at(s, y)), [front.n[0], 0, front.n[1]], colour)
  builder.concave(outline.map(([s, y]) => back.at(s, y)), [back.n[0], 0, back.n[1]], colour)
  const middle = [0, 1].map((k) => outline.reduce((sum, p) => sum + p[k], 0) / outline.length)
  outline.forEach(([s0, y0], i) => {
    const [s1, y1] = outline[(i + 1) % outline.length]
    let n = [y1 - y0, s0 - s1]
    const l = Math.hypot(...n)
    if (n[0] * ((s0 + s1) / 2 - middle[0]) + n[1] * ((y0 + y1) / 2 - middle[1]) < 0) n = flip(n)
    builder.poly([front.at(s0, y0), front.at(s1, y1), back.at(s1, y1), back.at(s0, y0)], f.direction(n[0] / l, 0, n[1] / l), colour)
  })
}

/** Lines of text on a face that looks to the front, from the top down. Each line is [text, y, height, width?]. */
export function words({ ctx, f, near }, t, lines, { s = 0, colour = CUT, builder = ctx.plaster, depth = 0.012, weight = 0.15 } = {}) {
  if (near) for (const [text, y, height, width] of lines) lettering(builder, f.south(t), text, { s, y, height, width, colour, d: 0, depth, weight, sides: false })
}

/** A sculpture at `s`, `out` metres before the middle and `y` above the base. `turn` is in degrees, from the front of the monument to its left. */
export function figure(m, name, { y = 0, s = 0, out = 0, scale = 1, turn = 0, colour, stone }) {
  addFigure(m.ctx, name, place(...m.f.at(s, -out, y), m.angle + (turn * Math.PI) / 180, scale), { near: m.near, colour, stone })
}

/** A wreath on the front. */
export function wreath(m, r, y, out, colour = DARK) {
  m.ctx.metal.add(new THREE.TorusGeometry(r, r * 0.22, m.near ? 6 : 3, m.near ? 18 : 6), m.at(y, 1, out), colour)
}

/** An obstacle with four corners, for long shapes. */
export function solid(m, [s0, s1], [t0, t1], y1 = Infinity) {
  m.ctx.colliders.push({ ring: wound(m.f.ring(s0, s1, t0, t1)), ...(y1 < Infinity && { y1: m.base + y1 }) })
}

/** Wall frame whose height goes up along a slope that leans back by `back` per metre. */
export function leaning({ f, base }, t, back) {
  const wall = f.south(t)
  const k = Math.hypot(1, back)
  return { ...wall, at: (s, y, d = 0) => wall.at(s, (y + d * back) / k, (d - y * back) / k), base }
}

/** A low lamp on the ground, `out` metres before the middle. Bronze is almost black in the evening without one.
 * The light of a lamp has no direction here, so for a tall monument its source is `high` above the ground. */
export function groundLamp({ ctx, f, base, site, near }, out, high = 0.45) {
  const [x, , z] = f.at(0, -out, 0)
  const y = site.ground(x, z) - base
  if (near) ctx.metal.box(f.south(-out), -0.14, 0.14, y - 0.05, y + 0.16, -0.09, 0.09, IRON, { back: true })
  ctx.glow.poly([[-0.11, 0.15, -0.095], [0.11, 0.15, -0.095], [0.11, 0.05, -0.095], [-0.11, 0.05, -0.095]].map(([s, h, d]) => f.south(-out).at(s, y + h, d)), f.direction(0, 1), [5, 4.5, 3.8])
  ctx.field.add(...f.at(0, -out + 0.4, y + high), '#ffeedb', 10 + high * 4, 9)
}
