import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lid, side, skirt, slope, wound } from './classic.js'
import { ball, blob, bust, limb, loft, place, seated, standing } from './figures.js'
import { axes } from './gothic.js'
import { fence } from './rail.js'

const GREEN = rgb('#8fc2ab')
const DARK = rgb('#75847c')
const BLACK = rgb('#50535a')
const RED = rgb('#b38c7d')
const GREY = rgb('#aaa296')
const PALE = rgb('#cfcac0')
const IRON = rgb('#25272a')
const BRICK = rgb('#b4553a')
const SNOW = rgb('#c9d2e0')

const STANDING = [[0, 0, 0, 0.2, 0.2], [0, 0.9, 0, 0.24, 0.18], [0, 1.4, 0, 0.24, 0.15], [0, 1.52, 0, 0.09, 0.09], [0, 1.68, 0.02, 0.12, 0.13], [0, 1.82, 0, 0.05, 0.05]]
const SEATED = [[0, 0, 0, 0.35, 0.5], [0, 0.55, 0, 0.3, 0.4], [0, 1.05, -0.1, 0.25, 0.18], [0, 1.2, 0, 0.09, 0.09], [0, 1.34, 0.05, 0.12, 0.13], [0, 1.48, 0.05, 0.05, 0.05]]
const BUST = [[0, 0, 0, 0.12, 0.12], [0, 0.3, 0, 0.26, 0.15], [0, 0.46, 0, 0.09, 0.09], [0, 0.63, 0.02, 0.12, 0.13], [0, 0.78, 0, 0.05, 0.05]]

// `turn` is the direction the monument looks: 0 is south, 90 is east.
const MEMORIALS = {
  // Karl Ernst von Baer
  333238657: { turn: 180, r: 2.1, build: baer },
  // Kristjan Jaak Peterson
  429770735: { turn: 60, r: 2.6, build: peterson },
  // Willem Reiman
  448306423: { turn: 90, r: 1, build: reiman },
  // Johann Carl Simon Morgenstern
  429770737: { turn: 0, r: 1.2, build: obelisk },
  // Johan Skytte
  429770738: { turn: 45, r: 1.2, build: disc },
  // Friedrich Robert Faehlmann
  429784160: { turn: 192, r: 1.1, build: (m) => pillar(m, { stone: GREY, bronze: DARK, steps: 2, half: 0.42, high: 2.3, scale: 1.35 }) },
  // Alexander Schmidt
  444250213: { turn: 90, r: 0.7, build: (m) => pillar(m, { stone: RED, bronze: GREEN, steps: 1, half: 0.45, high: 1.9, scale: 1.7, plain: true }) },
  // Friedrich Georg Wilhelm von Struve
  429770740: { turn: 0, r: 1.7, build: stele },
  // Nikolay Pirogov
  429770741: { turn: 90, r: 1, build: pirogov },
  // Ernst von Bergmann
  9143057565: { turn: 90, r: 2, build: bergmann },
  // Monument of the Nations
  448306425: { turn: 0, r: 1.7, build: nations },
  // Michael Andreas Barclay de Tolly
  388188288: { turn: 270, r: 1.6, build: barclay },
  // Gustav II Adolf
  333238656: { turn: 0, r: 1.5, build: gustav },
}

export const ids = Object.keys(MEMORIALS).map(Number)

export function build(ctx, site) {
  const [x, z] = site.ring[0]
  const { turn, r, build: make } = MEMORIALS[site.id]
  const angle = (turn * Math.PI) / 180
  const around = Array.from({ length: 8 }, (_, k) => site.ground(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r))
  const base = Math.max(...around, site.ground(x, z))
  const f = axes([x, z], -angle, base)
  const m = {
    ctx, site, x, z, angle, base, f,
    near: !site.far,
    low: Math.min(...around) - base - 0.3,
    // Matrix for a figure at `y`, `out` metres to the front.
    at: (y, scale = 1, out = 0) => place(...f.at(0, -out, y), angle, scale),
  }
  make(m)
  ctx.colliders.push({ x, z, r })
}

/** Square block, optionally narrower at the top. */
function tier({ ctx, f, base }, half, [y0, y1], colour, { top = half, snow = false, deep = 1, builder = ctx.plaster, s = 0, t = 0 } = {}) {
  const ring = (h) => wound(f.ring(s - h, s + h, t - h * deep, t + h * deep))
  skirt(builder, ring(half), base + y0, ring(top), base + y1, colour)
  lid(snow ? ctx.snow : builder, ring(top), base + y1 + (snow ? 0.03 : 0), snow ? SNOW : colour)
}

function baer(m) {
  tier(m, 1.75, [m.low, 0.35], RED, { snow: true })
  for (const s of [-1.35, 1.35]) for (const t of [-1.35, 1.35]) tier(m, 0.42, [m.low, 0.62], RED, { s, t, snow: true })
  tier(m, 1.25, [0.35, 0.95], BLACK)
  tier(m, 1.05, [0.95, 1.12], BLACK, { top: 0.95 })
  tier(m, 0.95, [1.12, 2.5], BLACK, { top: 0.9 })
  tier(m, 0.94, [2.5, 2.7], BLACK, { top: 1.06 })
  tier(m, 1.08, [2.7, 2.92], BLACK, { snow: true })
  // Bronze wreath on the front.
  m.ctx.metal.add(new THREE.TorusGeometry(0.3, 0.07, m.near ? 6 : 3, m.near ? 18 : 6), m.at(1.85, 1, 0.98), DARK)
  if (m.near) seated(m.ctx, m.at(2.92, 1.42), DARK)
  else blob(m.ctx.metal, m.at(2.92, 1.42), SEATED, DARK)
  fence(m.ctx, m.site, wound(m.f.ring(-4, 4, -4, 4)), { high: 1.05, near: m.near, step: 0.3, colour: IRON, closed: true })
}

function peterson(m) {
  const { ctx, f, near } = m
  // Granite wedge that comes out of the slope.
  const [w, top] = [2.3, 1.25]
  const p = (s, t, y) => f.at(s, t, y)
  const front = [p(-w - 0.4, -2.4, m.low), p(w + 0.4, -2.4, m.low), p(w - 0.3, -1.1, top), p(-w + 0.3, -1.1, top)]
  slope(ctx.plaster, front, BLACK)
  for (const s of [-1, 1]) ctx.plaster.poly([p(s * (w + 0.4), -2.4, m.low), p(s * (w - 0.3), -1.1, top), p(s * (w - 0.3), 1.6, top), p(s * (w - 0.3), 1.6, m.low)], f.direction(s, 0), BLACK)
  lid(ctx.snow, wound(f.ring(-w + 0.3, w - 0.3, -1.1, 1.6)), m.base + top, SNOW)
  ctx.plaster.poly([p(-w + 0.3, 1.6, m.low), p(w - 0.3, 1.6, m.low), p(w - 0.3, 1.6, top), p(-w + 0.3, 1.6, top)], f.direction(0, 1), BLACK)
  const at = m.at(top, 1.3)
  if (!near) return blob(ctx.metal, at, STANDING, DARK)
  standing(ctx, at, DARK, { coat: 0.72, left: [[0.29, 1.12, 0.02], [0.27, 0.86, 0.1]], right: [[-0.3, 1.16, 0.06], [0.02, 1.3, 0.26]], stride: 0.1 })
  limb(ctx.metal, at, [[0.05, 0, 0.3, 0.018], [0.02, 1.42, 0.27, 0.016]], DARK, 5)
}

function reiman(m) {
  tier(m, 0.95, [m.low, 0.25], GREY, { snow: true })
  tier(m, 0.72, [0.25, 1.7], PALE, { top: 0.62 })
  tier(m, 0.58, [1.7, 1.82], GREEN, { builder: m.ctx.metal })
  const at = m.at(1.82, 1.35)
  if (!m.near) return blob(m.ctx.metal, at, STANDING, GREEN)
  standing(m.ctx, at, GREEN, { coat: 0.45, cape: true, beard: true, left: [[0.25, 1.14, 0.1], [0.05, 1.22, 0.24]], right: [[-0.25, 1.14, 0.08], [-0.02, 1.16, 0.24]], stride: 0.16 })
  for (const [k, y] of [[0, 0.03], [1, 0.09]]) m.ctx.metal.add(new THREE.BoxGeometry(0.26, 0.055, 0.2 - k * 0.02), at.clone().multiply(new THREE.Matrix4().makeTranslation(-0.25, y, -0.18)), GREEN)
}

function obelisk(m) {
  for (const [half, y0, y1] of [[1.15, m.low, 0.15], [0.98, 0.15, 0.32], [0.82, 0.32, 0.5]]) tier(m, half, [y0, y1], GREY, { snow: true })
  tier(m, 0.66, [0.5, 1.35], PALE)
  tier(m, 0.7, [1.35, 1.43], PALE, { top: 0.6 })
  tier(m, 0.55, [1.43, 3.8], PALE, { top: 0.46 })
  tier(m, 0.5, [3.8, 3.92], PALE, { top: 0.16 })
  ball(m.ctx.plaster, m.at(0), [0, 4.08, 0, 0.19], PALE, m.near ? 14 : 6)
  ball(m.ctx.snow, m.at(0), [0, 4.19, 0, 0.15], SNOW, m.near ? 10 : 5, [1, 0.5, 1])
  m.ctx.metal.box(m.f.south(-0.53), -0.14, 0.14, 1.9, 2.15, 0, 0.03, DARK)
}

/** Standing white disc and a dark disc on the ground. The lettering of the original is left out. */
function disc(m) {
  const { ctx, near } = m
  const n = near ? 36 : 12
  const lean = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.12)
  const at = m.at(1.12).multiply(lean)
  ctx.plaster.add(new THREE.CylinderGeometry(1.1, 1.1, 0.24, n), at, PALE)
  if (near) {
    for (const r of [1.04, 0.56]) ctx.plaster.add(new THREE.TorusGeometry(r, 0.025, 5, n).rotateX(Math.PI / 2), at.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.12, 0)), GREY)
    const relief = m.at(1.12, 1, 0.13)
    ball(ctx.plaster, relief, [0, 0.1, 0.03, 0.2], GREY, 12, [0.8, 1.15, 0.25])
    ball(ctx.plaster, relief, [0, -0.26, 0.05, 0.36], GREY, 12, [1, 0.55, 0.14])
  }
  ctx.plaster.add(new THREE.CylinderGeometry(1.1, 1.1, 0.2, n), m.at(0.02, 1, 1.75), BLACK)
  ctx.snow.add(new THREE.CylinderGeometry(1.06, 1.08, 0.05, n), m.at(0.14, 1, 1.75), SNOW)
  ctx.snow.add(new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.42, 0.09, 0.15), m.at(2.15, 1, 0.12), SNOW)
}

function pillar(m, { stone, bronze, steps, half, high, scale, plain }) {
  for (let k = 0; k < steps; k++) tier(m, half * (1.45 + 0.55 * (steps - k)), [k ? k * 0.18 : m.low, (k + 1) * 0.18], GREY, { snow: true })
  const y = steps * 0.18
  if (!plain) tier(m, half * 1.22, [y, y + 0.55], stone)
  tier(m, half, [plain ? y : y + 0.55, y + high], stone, { top: half * 0.95 })
  if (!plain) tier(m, half * 1.14, [y + high, y + high + 0.26], stone)
  const at = m.at(y + high + (plain ? 0 : 0.26), scale)
  if (m.near) bust(m.ctx, at, bronze, { beard: plain, square: plain })
  else blob(m.ctx.metal, at, BUST, bronze)
}

/** Slim white pillar in front of a curved granite wall. */
function stele(m) {
  const { ctx, f, base, near } = m
  tier(m, 0.42, [m.low, 6.2], PALE, { deep: 0.45, snow: true })
  if (near) for (let y = 0.3; y < 6.1; y += 0.3) ctx.plaster.box(f.south(-0.19), -0.42, 0.42, y, y + 0.02, 0, 0.012, GREY)
  const n = near ? 10 : 4
  const p = (k, d) => {
    const a = -0.62 + (1.24 * k) / n
    return f.point(Math.sin(a) * (4.2 + d), 4.6 - Math.cos(a) * (4.2 + d))
  }
  const y = (k) => base + 1.35 + 0.25 * Math.abs((2 * k) / n - 1)
  for (let k = 0; k < n; k++) {
    const ring = wound([p(k, 0), p(k + 1, 0), p(k + 1, 0.3), p(k, 0.3)])
    skirt(ctx.plaster, ring, base + m.low, ring, y(k + 0.5), GREY)
    lid(ctx.snow, ring, y(k + 0.5) + 0.03, SNOW)
    ctx.colliders.push({ ring })
  }
}

function pirogov(m) {
  tier(m, 1.05, [m.low, 0.25], GREY, { snow: true })
  tier(m, 0.72, [0.25, 0.6], RED)
  tier(m, 0.6, [0.6, 1.9], RED, { top: 0.55 })
  const at = m.at(1.9, 1.4)
  if (!m.near) return blob(m.ctx.metal, at, STANDING, DARK)
  standing(m.ctx, at, DARK, { coat: 0.5, beard: true, left: [[0.28, 1.13, 0.02], [0.26, 0.86, 0.08]], right: [[-0.28, 1.13, 0.02], [-0.16, 0.98, 0.2]] })
}

function bergmann(m) {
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
  ctx.plaster.box(wall, -0.48, 0.48, m.low, 0.95, 0, 0.75, GREY)
  ctx.plaster.box(wall, -0.42, 0.42, 0.95, 2.6, 0, 0.62, GREY)
  const at = m.at(2.6, 1.35, 0.32)
  if (m.near) bust(ctx, at, GREEN, { beard: true, square: true })
  else blob(ctx.metal, at, BUST, GREEN)
}

/** Brick monument with four dark plates and a ball on top. */
function nations(m) {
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
  for (let i = 0; i < 4; i++) {
    const w = side(ring, i, m.base)
    ctx.metal.box(w, 0.42, 1.82, 1.25, 2.5, 0, 0.05, BLACK)
  }
}

function barclay(m) {
  const { ctx, near } = m
  tier(m, 1.6, [m.low, 0.35], RED, { snow: true })
  tier(m, 1.35, [0.35, 0.85], RED, { top: 1.22 })
  tier(m, 1.15, [0.85, 2], RED)
  tier(m, 1.22, [2, 2.12], RED, { snow: true })
  tier(m, 0.62, [2.12, 4.7], RED, { top: 0.56 })
  tier(m, 0.6, [4.7, 4.95], RED, { top: 0.72 })
  tier(m, 0.45, [4.95, 5.07], DARK, { builder: ctx.metal })
  // Flags, shields and a helmet lean on the pillar.
  const at = m.at(2.12)
  for (let k = 0; k < (near ? 16 : 6); k++) {
    const a = (k / (near ? 16 : 6)) * Math.PI * 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    limb(ctx.metal, at, [[c * 1.02, 0, s * 1.02, near ? 0.05 : 0.2], [c * 0.72, 1.05 + 0.35 * Math.sin(k * 2.3) ** 2, s * 0.72, near ? 0.035 : 0.1]], DARK, near ? 4 : 3)
  }
  if (near) for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    ball(ctx.metal, at, [c * 0.88, 0.5, s * 0.88, 0.27], DARK, 8, [0.9, 1.1, 0.9])
    ball(ctx.metal, at, [c * 0.8, 1, s * 0.8, 0.15], DARK, 7, [1, 1.3, 1])
    ball(ctx.metal, at, [(c + s) * 0.78, 0.22, (s - c) * 0.78, 0.22], DARK, 7)
  }
  const top = m.at(5.07, 2.1)
  if (near) bust(ctx, top, DARK, { cloak: true })
  else blob(ctx.metal, top, BUST, DARK)
}

function gustav(m) {
  const { ctx, near } = m
  tier(m, 1.45, [m.low, 0.25], GREY, { snow: true })
  tier(m, 0.95, [0.25, 0.5], GREY, { snow: true })
  tier(m, 0.52, [0.5, 0.95], RED)
  tier(m, 0.45, [0.95, 2.35], RED, { top: 0.4 })
  tier(m, 0.44, [2.35, 2.5], RED, { top: 0.58 })
  tier(m, 0.38, [2.5, 2.85], RED)
  const at = m.at(2.85, 1.2)
  if (!near) return blob(ctx.metal, at, STANDING, BLACK)
  standing(ctx, at, BLACK, { coat: 0.68, cape: true, hat: true, beard: true, left: [[0.38, 1.18, -0.06], [0.24, 0.98, 0.1]], right: [[-0.36, 1.2, 0.1], [-0.54, 1.05, 0.3]], stride: 0.14 })
  loft(ctx.metal, at, [[0, 1.46, 0, 0.17, 0.15], [0, 1.52, 0, 0.2, 0.17], [0, 1.55, 0, 0.1, 0.1]], BLACK)
}
