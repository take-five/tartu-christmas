// Monuments of the old town and of both banks of the river.
import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lid, ngon, skirt, wound } from '../classic.js'
import { axes } from '../gothic.js'
import { limb } from '../figures.js'
import { fence } from '../rail.js'
import { BLACK, BROWN, DARK, DEEP_RED, GREY, IRON, PALE, PATINA, RED, SNOW, figure, round, groundLamp, solid, tier, words } from './parts.js'

const MARBLE = rgb('#dcdcd8')
const CONCRETE = rgb('#c4beb0')
const BOARDS = rgb('#a39a8e')
const WHITE = rgb('#c9ced2')
const PINK = rgb('#bfa495')
// The head of Luts has almost the colour of its boulder.
const STONE_GREY = rgb('#a09c92')
const LETTERS = rgb('#c8c4b8')

export function barclay(m) {
  const { ctx, near } = m
  tier(m, 1.22, [m.low, 0.32], GREY, { top: 1.14 })
  tier(m, 1.02, [0.32, 1.35], RED, { top: 0.9 })
  tier(m, 0.84, [1.35, 1.52], RED, { snow: true })
  tier(m, 0.46, [1.52, 3.75], RED, { top: 0.42 })
  tier(m, 0.46, [3.75, 3.95], RED, { top: 0.56 })
  words(m, -0.45, [['ГEHEPAЛЪ', 3.5, 0.08, 0.5], ['ФEЛЬДMAPШAЛУ', 3.38, 0.08, 0.68], ['KHЯЗЮ', 3.22, 0.08, 0.3], ['БAPKЛAЮ ДE TOЛЛИ', 3.06, 0.08, 0.72]], { colour: IRON })
  for (const wall of [m.f.south(-0.97), m.f.west(-0.97), m.f.east(0.97)]) ctx.plaster.box(wall, -0.62, 0.62, 0.62, 1.08, 0, 0.04, MARBLE)
  figure(m, 'barclayTrophies', { y: 1.52, scale: 0.8, colour: DARK })
  figure(m, 'barclay', { y: 3.95, scale: 2, colour: DARK })
  // Low iron fence around the lawn.
  fence(ctx, m.site, ngon([m.x, m.z], 3.6, near ? 20 : 8), { high: 0.75, near, step: 0.24, colour: IRON, closed: true, collide: false })
}

export function fatherAndSon(m) {
  figure(m, 'fatherAndSon', { y: 0, scale: 1.08, colour: BLACK })
  m.ctx.plaster.box(m.f.south(-1.05), 1.0, 1.5, m.low, 0.06, 0, 0.35, PALE)
}

export function writers(m) {
  const { ctx, f, near } = m
  const top = 0.14
  // The wall of the house is behind the bench, so the platform goes from there to the front.
  skirt(ctx.plaster, wound(f.ring(-2.2, 2.4, -1.9, 0.85)), m.base + m.low, wound(f.ring(-2.2, 2.4, -1.9, 0.85)), m.base + top, RED)
  lid(ctx.plaster, wound(f.ring(-2.2, 2.4, -1.9, 0.85)), m.base + top, RED)
  const seat = top + 0.46 * 1.12
  ctx.plaster.box(f.south(0), -1.75, 1.75, seat - 0.14, seat, -0.24, 0.26, DEEP_RED, { back: true })
  for (const s of [-1.1, 1.1]) ctx.plaster.box(f.south(0), s - 0.09, s + 0.09, top, seat - 0.14, -0.18, 0.2, DEEP_RED, { back: true })
  ctx.snow.box(f.south(0), -0.5, 0.42, seat, seat + 0.04, -0.2, 0.22, SNOW, { back: true })
  figure(m, 'oscarWilde', { y: top, s: -0.95, scale: 1.12, turn: 8, colour: BROWN })
  figure(m, 'eduardVilde', { y: top, s: 0.98, scale: 1.12, turn: -6, colour: BROWN })
  // Street lamp behind the bench.
  const [x, y, z] = f.at(0, 0.42, top)
  const post = new THREE.LatheGeometry([[0.13, 0], [0.13, 0.4], [0.055, 0.5], [0.045, 1.55], [0.075, 1.6], [0.035, 1.7], [0.03, 2.2], [0.09, 2.28]].map(([r, h]) => new THREE.Vector2(r, h)), near ? 10 : 4)
  const at = (h) => new THREE.Matrix4().makeTranslation(x, y + h, z)
  ctx.metal.add(post, at(0), IRON)
  ctx.metal.box(f.south(0.42), -0.24, 0.24, top + 2, top + 2.03, -0.012, 0.012, IRON, { back: true })
  ctx.glow.add(new THREE.CylinderGeometry(0.17, 0.09, 0.36, near ? 6 : 4), at(2.47), [5.2, 2.9, 1.15])
  ctx.metal.add(new THREE.CylinderGeometry(0.03, 0.21, 0.16, near ? 6 : 4), at(2.73), IRON)
  ctx.field.add(...f.at(0, -0.1, top + 2.5), '#ffa64d', 20, 11)
  solid(m, [-1.8, 1.8], [-0.75, 0.6])
}

export function kalevipoeg(m) {
  for (const [k, half] of [2.3, 1.95, 1.6].entries()) tier(m, half, [k ? k * 0.17 : m.low, (k + 1) * 0.17], PALE, { snow: true })
  tier(m, 1.12, [0.51, 2.35], PALE)
  tier(m, 0.92, [2.35, 2.55], PALE, { snow: true })
  words(m, -1.12, [['1918   1920', 1.95, 0.17, 1.1]], { colour: GREY })
  figure(m, 'kalevipoeg', { y: 2.55, scale: 1.65, colour: BLACK })
}

export function kreutzwald(m) {
  tier(m, 0.7, [m.low, 0.16], GREY, { snow: true })
  tier(m, 0.52, [0.16, 2.3], GREY, { top: 0.42 })
  words(m, -0.46, [['FR.R.', 1.88, 0.11, 0.3], ['KREUTZWALD', 1.7, 0.12, 0.72], ['1803 1882', 1.55, 0.08, 0.42]])
  tier(m, 0.38, [2.3, 2.58], GREY, { deep: 0.72 })
  figure(m, 'kreutzwald', { y: 2.58, scale: 1.75, colour: GREY, stone: true })
}

export function luts(m) {
  const box = (s, y0, y1, d) => {
    const ring = wound(m.f.ring(-s, s, -d, d))
    skirt(m.ctx.plaster, ring, m.base + y0, ring, m.base + y1, GREY)
    lid(m.ctx.snow, ring, m.base + y1 + 0.02, SNOW)
  }
  box(1.55, m.low, 0.26, 0.8)
  box(0.98, 0.26, 0.98, 0.44)
  words(m, -0.44, [['OSKAR LUTS', 0.56, 0.17, 1.25]], { s: -0.12 })
  words(m, -0.44, [['1887', 0.65, 0.07, 0.2], ['1953', 0.56, 0.07, 0.2]], { s: 0.66 })
  figure(m, 'lutsBoulder', { y: 0.93, colour: GREY, stone: true })
  figure(m, 'luts', { y: 2.28, s: -0.42, out: 0.24, scale: 2.7, colour: STONE_GREY })
  solid(m, [-1.6, 1.6], [-0.8, 0.8])
}

/** Jannsen on the corner of a low stage with a white steel tree, and Koidula, who runs beside the path. */
export function koidulaAndJannsen(m) {
  const { ctx, f, near } = m
  const high = 0.5
  const outline = [[-0.75, -0.32], [0.75, -0.32], [1.15, 1.9], [-0.6, 4.3], [-2.9, 3.4]].map(([s, t]) => f.point(s, t))
  const stage = wound(outline)
  skirt(ctx.plaster, stage, m.base + m.low, stage, m.base + high, CONCRETE)
  lid(ctx.wood, stage, m.base + high, BOARDS)
  lid(ctx.plaster, wound(f.ring(-0.7, 0.7, -0.3, 1.3)), m.base + high + 0.01, BLACK)
  figure(m, 'jannsen', { y: high - 0.46 * 1.12, scale: 1.12, out: 0.1, colour: BLACK })
  // The tree is a bent trunk of steel with bare branches.
  const at = m.at(high, 1, -2.4).clone()
  const tube = (points) => limb(ctx.metal, at, points, WHITE, near ? 8 : 4)
  tube([[-0.5, 0, 0, 0.15], [-0.42, 3.2, 0, 0.12], [-0.3, 4.1, 0.05, 0.1]])
  const branches = [
    [[-0.3, 4.1, 0.05, 0.09], [0.35, 4.9, 0.3, 0.06], [1.2, 5.1, 0.4, 0.045], [2, 5.0, 0.7, 0.03]], [[-0.35, 3.9, 0, 0.08], [-1.1, 4.8, -0.2, 0.06], [-1.6, 5.8, -0.1, 0.035]],
    [[-0.3, 4.1, 0.05, 0.08], [-0.2, 5.2, -0.3, 0.055], [0.2, 6.1, -0.5, 0.03]], [[0.35, 4.9, 0.3, 0.05], [0.7, 5.8, 0.2, 0.03]], [[-1.1, 4.8, -0.2, 0.05], [-2, 4.9, 0.2, 0.03]],
    [[1.2, 5.1, 0.4, 0.04], [1.6, 5.7, 0.1, 0.025]], [[-0.2, 5.2, -0.3, 0.045], [-0.7, 6.1, -0.7, 0.025]], [[-0.3, 4.2, 0, 0.06], [0.1, 4.8, -0.9, 0.045], [0.4, 5, -1.7, 0.025]],
  ]
  for (const branch of branches.slice(0, near ? 8 : 4)) tube(branch)
  ctx.colliders.push({ ring: stage, y1: m.base + high })
  // Koidula has her own dark slab.
  const [kx, kz] = [239.7, -114.7]
  const y = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => m.site.ground(kx + a, kz + b))) + 0.03
  const slab = ngon([kx, kz], 1.2, 4, 0.6)
  skirt(ctx.plaster, slab, y - 0.4, slab, y, BLACK)
  lid(ctx.snow, slab, y + 0.02, SNOW)
  const [ds, dt] = [kx - m.x, kz - m.z]
  figure(m, 'koidula', { s: ds * f.E[0] + dt * f.E[1], out: -(ds * f.N[0] + dt * f.N[1]), y: y - m.base, scale: 1.05, turn: 140 - m.turn, colour: BLACK })
  ctx.colliders.push({ x: kx, z: kz, r: 0.45 })
  const angle = (140 * Math.PI) / 180
  groundLamp({ ...m, f: axes([kx, kz], -angle, y), base: y }, 2.6)
  groundLamp(m, 2.4)
}

export function gustav(m) {
  tier(m, 1.55, [m.low, 0.2], PINK, { snow: true })
  tier(m, 1.05, [0.2, 0.46], PINK, { snow: true })
  tier(m, 0.6, [0.46, 0.95], RED, { top: 0.52 })
  tier(m, 0.5, [0.95, 2.45], RED, { top: 0.46 })
  tier(m, 0.5, [2.45, 2.6], RED, { top: 0.62 })
  tier(m, 0.5, [2.6, 2.9], RED, { top: 0.46 })
  words(m, -0.49, [['GUSTAVUS II ADOLPHUS', 2.22, 0.075, 0.8], ['REX SUECIAE', 2.08, 0.075, 0.46]], { colour: IRON })
  tier(m, 0.42, [2.9, 3], BLACK, { builder: m.ctx.metal })
  figure(m, 'gustavAdolf', { y: 3, scale: 1.2, colour: BLACK })
}

export function tonisson(m) {
  const { ctx, f, near } = m
  const scale = 1.3
  tier(m, 0.3, [m.low, 0.8], BLACK, { s: -0.17, t: 0.02 })
  tier(m, 0.3, [m.low, 0.8], MARBLE, { s: 0.47, t: -0.14, snow: true })
  figure(m, 'tonisson', { y: 0.8, scale, colour: PATINA })
  // Grey screen of thin metal blades behind him.
  const wall = f.south(1.4)
  for (const s of [-1.15, 1.15]) ctx.metal.box(wall, s - 0.04, s + 0.04, m.low, 4.6, -0.05, 0.05, GREY, { back: true })
  if (near) for (let y = 0.25; y < 4.55; y += 0.13) ctx.metal.box(wall, -1.12, 1.12, y, y + 0.07, -0.03, 0.03, GREY, { back: true })
  else ctx.metal.box(wall, -1.12, 1.12, 0.25, 4.55, -0.03, 0.03, GREY, { back: true })
  solid(m, [-1.2, 1.2], [1.3, 1.5])
}

export function treffner(m) {
  const { ctx, f } = m
  const wall = f.south(0)
  round(m, 2.35, [m.low, 0.2], DEEP_RED, { snow: true })
  ctx.plaster.box(wall, -1.45, -0.12, 0.2, 2.95, -0.75, -0.35, PINK, { back: true })
  ctx.plaster.box(wall, 0.22, 1.5, 0.2, 2.95, -0.75, -0.35, PINK, { back: true })
  ctx.plaster.box(wall, -1.75, 1.9, 2.95, 3.25, -1, -0.05, PINK, { back: true })
  ctx.snow.box(wall, -1.72, 1.87, 3.25, 3.32, -0.97, -0.08, SNOW, { back: true })
  // The relief on the right slab is a map of folded land.
  ctx.metal.box(wall, 0.32, 1.4, 0.3, 2.85, -0.35, -0.3, BLACK)
  if (m.near) for (const [s0, y0, s1, y1, h] of [[0.36, 2.2, 1.36, 2.6, 0.12], [0.4, 1.7, 1.3, 2.1, 0.16], [0.36, 1.2, 1.36, 1.35, 0.1], [0.5, 0.6, 1.36, 0.95, 0.18], [0.36, 0.42, 0.9, 0.5, 0.08]]) {
    ctx.metal.poly([[s0, y0], [s1, y1], [s1, y1 + h], [s0, y0 + h]].map(([s, y], i) => wall.at(s, y, i < 2 ? -0.24 : -0.29)), [wall.n[0], 0, wall.n[1]], BLACK)
  }
  words(m, 0.35, [['HUGO', 2.6, 0.13, 0.42], ['TREFFNER', 2.4, 0.13, 0.86]], { s: -0.78 })
  figure(m, 'treffner', { y: 0.2, s: -0.5, out: 0.65, scale: 1.15, colour: BLACK })
  solid(m, [-1.5, 1.55], [0.3, 0.8])
}

/** A "1" and five zeros of granite for the 100,000th citizen, who sits on the "1". */
export function citizen(m) {
  const { ctx, site, near } = m
  const wall = m.f.south(0)
  const deep = 0.42
  const base = (s) => {
    const [x, , z] = wall.at(s, 0)
    return site.ground(x, z) - m.base
  }
  const cube = (s0, s1, y0, y1) => ctx.plaster.box(wall, s0, s1, y0, y1, -deep, deep, PINK, { back: true })
  const one = -4.55
  const y = base(one)
  cube(one - 0.3, one + 0.3, y - 0.3, y + 2.15)
  figure(m, 'baby', { s: one, out: 0.18, y: y + 2.15, scale: 1.3, colour: DARK })
  solid(m, [one - 0.3, one + 0.3], [-deep, deep])
  groundLamp({ ...m, f: axes(m.f.point(one, 0), -m.angle, m.base) }, 3, 1.4)
  let s = -3.6
  for (const high of [1.95, 1.72, 1.45, 1.2, 0.95]) {
    const [y0, half] = [base(s + 0.6), 0.6]
    const mid = s + half
    // Two halves with a thin joint, and a slot through the middle.
    const [low, top, slot] = [y0 + high * 0.24, y0 + high * 0.78, 0.075]
    for (const sign of [-1, 1]) {
      const span = (a, b) => (sign < 0 ? [mid - b, mid - a] : [mid + a, mid + b])
      cube(...span(slot, half), y0 - 0.3, y0 + high)
      if (!near) continue
      cube(...span(0.012, slot), y0 - 0.3, low)
      cube(...span(0.012, slot), top, y0 + high)
    }
    ctx.snow.box(wall, s + 0.04, s + 1.16, y0 + high, y0 + high + 0.06, -deep + 0.04, deep - 0.04, SNOW, { back: true })
    solid(m, [s, s + 1.2], [-deep, deep])
    s += 1.2 + 0.62
  }
}

export function pold(m) {
  round(m, 1.9, [m.low, 0.16], BLACK, { snow: true })
  figure(m, 'pold', { y: 0.16, scale: 1.2, colour: DARK })
}

export function tubin(m) {
  round(m, 1.6, [m.low, 0.12], BLACK, { snow: true })
  figure(m, 'tubin', { y: 0.12, scale: 1.25, colour: BLACK })
}
