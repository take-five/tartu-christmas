// Monuments of the Toome hill and the park at its foot.
import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lid, side, slope, wound } from '../classic.js'
import { ball } from '../figures.js'
import { lettering } from '../parts/lettering.js'
import { fence } from '../rail.js'
import { BLACK, DARK, GREY, IRON, PALE, PATINA, RED, SLATE, SNOW, figure, leaning, round, slab, solid, tier, words, wreath } from './parts.js'

const BRICK = rgb('#b4553a')
const LETTERS = rgb('#c8c4b8')
const CONCRETE = rgb('#9a958c')
const STEEL = rgb('#b9bcbd')

export function baer(m) {
  tier(m, 1.75, [m.low, 0.35], RED, { snow: true })
  for (const s of [-1.35, 1.35]) for (const t of [-1.35, 1.35]) tier(m, 0.42, [m.low, 0.62], RED, { s, t, snow: true })
  tier(m, 1.2, [0.35, 0.95], BLACK)
  tier(m, 1.05, [0.95, 1.12], BLACK, { top: 0.9 })
  tier(m, 0.9, [1.12, 2.75], BLACK, { top: 0.82 })
  tier(m, 0.86, [2.75, 2.92], BLACK, { top: 1 })
  tier(m, 1.02, [2.92, 3.12], BLACK, { snow: true })
  words(m, -0.87, [['K.E.v.BAER.', 2.2, 0.27, 1.25]], { colour: LETTERS })
  wreath(m, 0.29, 1.68, 0.91)
  figure(m, 'baer', { y: 3.12, scale: 1.42, colour: DARK })
  fence(m.ctx, m.site, wound(m.f.ring(-4, 4, -4, 4)), { high: 1.05, near: m.near, step: 0.3, colour: IRON, closed: true })
}

const POEM = ['Kas siis selle maa keel', 'Laulutuules ei või', 'Taevani tõustes üles', 'Igavikku omale otsida?']

export function peterson(m) {
  const { ctx, f, near } = m
  // Granite wedge that comes out of the slope.
  const [w, top, foot, edge] = [2.3, 1.25, -2.4, -1.1]
  const p = (s, t, y) => f.at(s, t, y)
  slope(ctx.plaster, [p(-w - 0.4, foot, m.low), p(w + 0.4, foot, m.low), p(w - 0.3, edge, top), p(-w + 0.3, edge, top)], GREY)
  for (const s of [-1, 1]) ctx.plaster.poly([p(s * (w + 0.4), foot, m.low), p(s * (w - 0.3), edge, top), p(s * (w - 0.3), 1.6, top), p(s * (w - 0.3), 1.6, m.low)], f.direction(s, 0), GREY)
  lid(ctx.snow, wound(f.ring(-w + 0.3, w - 0.3, edge, 1.6)), m.base + top, SNOW)
  ctx.plaster.poly([p(-w + 0.3, 1.6, m.low), p(w - 0.3, 1.6, m.low), p(w - 0.3, 1.6, top), p(-w + 0.3, 1.6, top)], f.direction(0, 1), GREY)
  if (near) {
    const back = (edge - foot) / (top - m.low)
    const face = leaning(m, foot - m.low * back, back)
    POEM.forEach((line, i) => lettering(ctx.plaster, face, line, { s: -0.55, y: 1.33 - i * 0.22, height: 0.15, width: [2, 1.6, 1.8, 2.15][i], weight: 0.19, lean: 0.25, d: 0.01, depth: 0.02, colour: BLACK, sides: false }))
    lettering(ctx.plaster, face, 'KRISTIAN JAAK PETERSON', { s: -0.2, y: 0.36, height: 0.16, width: 2.7, weight: 0.09, d: 0.01, depth: 0.004, colour: PALE, sides: false })
  }
  figure(m, 'peterson', { y: top, scale: 1.42, colour: BLACK })
}

export function reiman(m) {
  tier(m, 1.25, [m.low, 0.2], GREY, { snow: true })
  tier(m, 1.02, [0.2, 0.42], GREY, { snow: true })
  tier(m, 0.8, [0.42, 0.8], SLATE)
  tier(m, 0.72, [0.8, 2.5], SLATE, { top: 0.56 })
  words(m, -0.62, [['WILLEM', 2.2, 0.13, 0.52], ['REIMAN', 1.98, 0.15, 0.62], ['1861 1917', 1.82, 0.09, 0.46]])
  tier(m, 0.52, [2.5, 2.6], DARK, { builder: m.ctx.metal })
  figure(m, 'reiman', { y: 2.6, scale: 1.25, colour: DARK })
}

/** The bust stands on a pillar. No photo from near was found for Faehlmann, so his pillar is plain. */
export function pillarBust(name, { stone, bronze, steps, half, high, scale, text = [], plain }) {
  return (m) => {
    for (let k = 0; k < steps; k++) tier(m, half * (1.45 + 0.55 * (steps - k)), [k ? k * 0.18 : m.low, (k + 1) * 0.18], GREY, { snow: true })
    const y = steps * 0.18
    if (!plain) tier(m, half * 1.22, [y, y + 0.55], stone)
    tier(m, half, [plain ? y : y + 0.55, y + high], stone, { top: half * 0.95 })
    if (!plain) tier(m, half * 1.14, [y + high, y + high + 0.26], stone)
    words(m, -half, text.map(([line, from, ...size]) => [line, y + high - from, ...size]))
    figure(m, name, { y: y + high + (plain ? 0 : 0.26), scale, colour: bronze })
  }
}

export function pirogov(m) {
  tier(m, 1.05, [m.low, 0.18], GREY, { snow: true })
  tier(m, 0.8, [0.18, 1.12], GREY, { top: 0.74 })
  tier(m, 0.86, [1.12, 1.24], GREY, { snow: true })
  tier(m, 0.52, [1.24, 3.45], GREY, { top: 0.36 })
  words(m, -0.79, [['PIROGOV', 0.84, 0.13, 0.8], ['1810 1881', 0.67, 0.1, 0.66], ['ПИPOГOB', 0.46, 0.13, 0.8]])
  wreath(m, 0.2, 1.95, 0.49)
  tier(m, 0.26, [3.45, 3.52], DARK, { builder: m.ctx.metal })
  figure(m, 'pirogov', { y: 3.52, scale: 1.5, colour: DARK })
}

export function morgenstern(m) {
  for (const [half, y0, y1] of [[1.15, m.low, 0.15], [0.98, 0.15, 0.32], [0.82, 0.32, 0.5]]) tier(m, half, [y0, y1], GREY, { snow: true })
  tier(m, 0.66, [0.5, 1.35], GREY)
  tier(m, 0.7, [1.35, 1.43], GREY, { top: 0.6 })
  tier(m, 0.55, [1.43, 3.8], GREY, { top: 0.46 })
  tier(m, 0.5, [3.8, 3.92], GREY, { top: 0.16 })
  ball(m.ctx.plaster, m.at(0), [0, 4.08, 0, 0.19], GREY, m.near ? 14 : 6)
  ball(m.ctx.snow, m.at(0), [0, 4.19, 0, 0.15], SNOW, m.near ? 10 : 5, [1, 0.5, 1])
  m.ctx.metal.box(m.f.south(-0.53), -0.27, 0.27, 1.86, 2.09, 0, 0.03, IRON)
  words(m, -0.565, [['AREA', 1.99, 0.05, 0.14], ['MORGENSTERNIANA', 1.9, 0.05, 0.46]], { colour: LETTERS, builder: m.ctx.metal, depth: 0.004 })
}

/** The monument of Johan Skytte is a large stamp of steel that leans on its handle, and the dark print that it made. */
export function skytte(m) {
  const { ctx, near, f } = m
  const n = near ? 40 : 12
  const lean = 0.16
  const r = 1.1
  const middle = m.at(r + 0.02)
  const at = middle.clone().multiply(new THREE.Matrix4().makeRotationX(-lean))
  const upright = at.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
  ctx.metal.add(new THREE.CylinderGeometry(r, r, 0.28, n), upright, STEEL)
  const shift = (z) => at.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z))
  ctx.metal.add(new THREE.CylinderGeometry(0.24, 0.34, 1.1, near ? 16 : 6).rotateX(Math.PI / 2), shift(-0.65), STEEL)
  ctx.metal.add(new THREE.SphereGeometry(0.4, near ? 18 : 7, near ? 12 : 5), shift(-1.3), STEEL)
  round(m, 2.6, [m.low, 0.03], GREY, { t: -0.6 })
  round(m, r, [0, 0.13], BLACK, { s: 1.55, t: -1.3, snow: true })
  ctx.colliders.push({ x: f.point(1.55, -1.3)[0], z: f.point(1.55, -1.3)[1], r }, { x: f.point(0, 1.3)[0], z: f.point(0, 1.3)[1], r: 0.45 })
  if (!near) return
  const wall = f.south(0)
  const point = new THREE.Vector3()
  // Wall frame on the disc, turned by `a` around its middle.
  const face = (a, out) => ({ ...wall, at: (s, y, d = 0) => point.set(s * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - s * Math.sin(a), 0.14 + d).applyMatrix4(at).toArray() })
  const put = (text, a, y, height, colour, deep) => lettering(ctx.metal, face(a), text, { s: 0, y, height, weight: 0.17, d: 0, depth: deep, colour, sides: deep > 0.02 })
  const BRIGHT = rgb('#e4e6e6')
  ;[...'JOHAN'].forEach((c, i) => put(c, (i - 2) * 0.42, 0.74, 0.26, BRIGHT, 0.045))
  ;[...'SKYTTE'].forEach((c, i) => put(c, -(i - 2.5) * 0.4, -1, 0.26, BRIGHT, 0.045))
  for (const [text, s] of [['1577', -0.82], ['1645', 0.82]]) lettering(ctx.metal, face(0), text, { s, y: -0.07, height: 0.15, weight: 0.13, d: 0, depth: 0.006, colour: IRON, sides: false })
  ctx.metal.add(new THREE.TorusGeometry(0.6, 0.018, 4, n), shift(0.14), GREY)
  // The portrait is an engraving, so flat dark and light shapes stand for the hair, the beard, the collar and the coat.
  const shape = (points, colour, d) => ctx.metal.concave(points.map(([s, y]) => face(0).at(s, y, d * 4)), [wall.n[0], 0, wall.n[1]], colour)
  const oval = (s, y, rx, ry) => Array.from({ length: 14 }, (_, k) => [s + Math.cos((k / 14) * 6.283) * rx, y + Math.sin((k / 14) * 6.283) * ry])
  shape([[-0.42, -0.4], [0.42, -0.4], [0.5, -0.25], [0.3, -0.08], [-0.28, -0.08], [-0.5, -0.25]], IRON, 0.004)
  shape(oval(0, -0.09, 0.27, 0.09), BRIGHT, 0.006)
  shape(oval(0, 0.22, 0.2, 0.24), IRON, 0.008)
  shape(oval(-0.02, 0.17, 0.145, 0.21), BRIGHT, 0.01)
  shape([[-0.12, 0.05], [0.08, 0.05], [0.04, -0.13], [-0.02, -0.18], [-0.08, -0.13]], GREY, 0.012)
  for (const s of [-0.085, 0.045]) shape(oval(s, 0.21, 0.03, 0.013), IRON, 0.014)
  shape([[-0.13, 0.075], [-0.02, 0.1], [0.09, 0.075], [-0.02, 0.07]], IRON, 0.014)
  shape([[-0.035, 0.22], [0, 0.12], [-0.05, 0.12]], GREY, 0.014)
}

/** Two pillars of concrete, a thin bar between them and a block with sharp corners. */
export function struve(m) {
  slab(m, [[-1.3, m.low], [-0.62, m.low], [-0.32, 6.4], [-1.25, 6.4]], [-0.45, 0.45], CONCRETE)
  slab(m, [[-0.2, 2.6], [0.05, 1], [0.95, 1], [1.2, 6.1], [0.6, 6.1]], [-0.3, 0.3], CONCRETE)
  slab(m, [[-0.62, 1.05], [-0.1, m.low], [2.15, m.low], [2.45, 1.3], [1.6, 1.75], [0.4, 1.4]], [-0.85, 0.85], CONCRETE)
  m.ctx.metal.box(m.f.south(-0.36), -0.75, 0.65, 2.7, 2.8, 0, 0.1, STEEL, { back: true })
  m.ctx.snow.box(m.f.south(-0.36), -0.75, 0.65, 2.8, 2.84, 0, 0.1, SNOW, { back: true })
  slab(m, [[2.45, 1.32], [1.6, 1.77], [0.4, 1.42], [0.4, 1.47], [1.6, 1.82], [2.45, 1.37]], [-0.8, 0.8], SNOW, m.ctx.snow)
  solid(m, [-1.3, -0.4], [-0.45, 0.45])
  solid(m, [-0.6, 2.4], [-0.85, 0.85])
}

export function bergmann(m) {
  const { ctx, f } = m
  const wall = f.south(0)
  const box = (s, y0, y1, d0, d1, colour = GREY) => ctx.plaster.box(wall, -s, s, y0, y1, d0, d1, colour, { back: true })
  box(2, m.low, 1, -0.7, 0.1)
  box(1.6, 1, 1.9, -0.6, 0)
  box(1.38, 1.9, 4, -0.6, 0)
  box(1.45, 4, 4.15, -0.65, 0.06)
  box(1.4, 4.15, 4.35, -0.6, 0.02)
  // Pediment and the curved sides.
  for (const [d, sign] of [[0.08, 1], [-0.68, -1]]) ctx.plaster.poly([[-1.52, 4.35], [1.52, 4.35], [1.42, 4.6], [0, 5], [-1.42, 4.6]].map(([s, y]) => wall.at(s, y, d)), [wall.n[0] * sign, 0, wall.n[1] * sign], GREY)
  for (const s of [-1, 1]) {
    slope(ctx.snow, [wall.at(s * 1.5, 4.58, 0.1), wall.at(0, 5.02, 0.1), wall.at(0, 5.02, -0.7), wall.at(s * 1.5, 4.58, -0.7)], SNOW)
    const curve = [[2, 1], [1.72, 1.3], [1.62, 1.9]]
    for (const [d, sign] of [[0, 1], [-0.6, -1]]) ctx.plaster.poly([[1.38, 1], ...curve, [1.38, 1.9]].map(([a, y]) => wall.at(s * a, y, d)), [wall.n[0] * sign, 0, wall.n[1] * sign], GREY)
    for (let k = 1; k < curve.length; k++) slope(ctx.snow, [curve[k - 1], curve[k]].flatMap(([a, y], i) => (i ? [wall.at(s * a, y, -0.6), wall.at(s * a, y, 0)] : [wall.at(s * a, y, 0), wall.at(s * a, y, -0.6)])), SNOW)
  }
  if (m.near) for (const [s, y0, y1] of [[-0.75, 2.9, 4], [0.75, 2.9, 4]]) ctx.plaster.box(wall, s - 0.012, s + 0.012, y0, y1, 0, 0.012, PALE)
  if (m.near) for (const y of [1.9, 2.9]) ctx.plaster.box(wall, -1.36, 1.36, y - 0.012, y + 0.012, 0, 0.012, PALE)
  ctx.plaster.box(wall, -0.48, 0.48, m.low, 0.95, 0, 0.75, RED)
  ctx.plaster.box(wall, -0.42, 0.42, 0.95, 2.6, 0, 0.62, RED)
  words(m, -0.62, [['ERNST', 2.4, 0.09, 0.4], ['VON', 2.29, 0.05, 0.16], ['BERGMANN', 2.14, 0.09, 0.64]])
  figure(m, 'bergmann', { y: 2.6, out: 0.32, scale: 1.35, colour: PATINA })
}

/** Brick monument with four dark plates and a ball on top. */
export function nations(m) {
  const { ctx, near } = m
  const brick = ctx.brick ?? ctx.plaster
  const b = { builder: brick }
  tier(m, 1.6, [m.low, 0.4], GREY, { snow: true })
  for (const [half, y0, y1] of [[1.3, 0.4, 0.75], [1.22, 0.75, 0.95], [1.12, 0.95, 3], [1.22, 3, 3.2], [1.34, 3.2, 3.36], [1.08, 3.42, 3.75], [0.92, 3.75, 4.3]]) tier(m, half, [y0, y1], BRICK, b)
  tier(m, 1.42, [3.36, 3.42], BLACK, { snow: true })
  tier(m, 0.98, [4.3, 4.36], BLACK, { snow: true })
  tier(m, 0.6, [4.36, 4.5], BLACK, { snow: true, top: 0.4 })
  ball(ctx.metal, m.at(0), [0, 4.68, 0, 0.2], rgb('#a58a4c'), near ? 14 : 6)
  ctx.metal.box(m.f.south(0), -0.015, 0.015, 4.85, 5.2, -0.015, 0.015, IRON, { back: true })
  ctx.metal.box(m.f.south(0), -0.09, 0.09, 5.05, 5.08, -0.015, 0.015, IRON, { back: true })
  const ring = wound(m.f.ring(-1.12, 1.12, -1.12, 1.12))
  for (let i = 0; i < 4; i++) ctx.metal.box(side(ring, i, m.base), 0.42, 1.82, 1.25, 2.5, 0, 0.05, BLACK)
}
