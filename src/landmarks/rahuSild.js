import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { WARM } from '../light/Bulbs.js'
import { blockLine, railing } from './parts/railing.js'
import { kerbedRoad } from './parts/road.js'
import { bar, blockBelow, spanOf, steps, sweep, waterOf } from './parts/span.js'

// Concrete arch below the road, with open spandrels and an obelisk at each
// corner. At Christmas the obelisks carry garlands and the arch is lit blue.
export const ids = [730852867]
const RIBS = [-6.9, -2.3, 2.3, 6.9]
const OBELISK = 9
/** The river path of the old town is wide, so the pier stands beside it in the water. */
const OLD_TOWN_PIER = 11.4

const PALE = rgb('#c4c1b8')
const STONE = rgb('#a29d92')
const IRON = rgb('#16211e')

const shape = (site) => spanOf(site, { camber: 0.5, half: 9.2 })
export const deck = (site) => shape(site).deck

export function build(ctx, site) {
  const { far } = site
  const span = shape(site)
  const { height, length, half } = span
  const water = waterOf(site)
  kerbedRoad(ctx, span, { walk: 2.4, thickness: 0.7, colour: PALE, far })
  for (const d of [-half, half]) sweep(ctx.plaster, span, steps(0, length, far ? 6 : 24).map((s) => [s, height(s)]), { below: 0.35, d0: d - 0.18, d1: d + 0.18, colour: PALE })

  const [a, b] = [OLD_TOWN_PIER + 2.3, length - 9.5]
  const middle = (a + b) / 2
  const crown = height(middle) - 1.05
  const arch = (s) => crown - (crown - water - 0.5) * ((s - middle) / (middle - a)) ** 2
  for (const d of RIBS) {
    const path = steps(a, b, far ? 10 : 30).map((s) => [s, arch(s)])
    const depth = (i) => 0.35 + 0.3 * ((path[i][0] - middle) / (middle - a)) ** 2
    sweep(ctx.plaster, span, path, { below: depth, above: depth, d0: d - 0.65, d1: d + 0.65, colour: PALE })
    for (const s of steps(a + 1, b - 1, far ? 6 : 14)) {
      const [y0, y1] = [arch(s), height(s) - 0.65]
      if (y1 - y0 > 0.9) ctx.plaster.box(span, s - 0.2, s + 0.2, y0, y1, d - 0.45, d + 0.45, PALE, { back: true })
    }
  }
  for (const side of [-1, 1]) {
    for (const s of steps(a + 1, b - 1, 10)) ctx.field.add(...span.at(s, arch(s) - 0.6, side * (half + 1.6)), '#2f55ff', 7.5, 6)
  }

  for (const end of [0, 1]) {
    const post = end ? length + 0.4 : -0.4
    const inward = end ? -1 : 1
    const y = height(end ? length : 0)
    const between = (p, q) => [Math.min(p, q), Math.max(p, q)]
    // The bank wall and the pier leave a passage for the river path between them.
    const wall = between(post - inward * 2.5, post + inward * 1.6)
    const pier = end ? between(post - 9.9, post - 7.2) : [OLD_TOWN_PIER, OLD_TOWN_PIER + 2.7]
    for (const [s0, s1] of [wall, pier]) {
      ctx.plaster.box(span, s0, s1, water - 1, y - 0.6, -half + 0.2, half - 0.2, STONE, { back: true })
      blockBelow(ctx, span, s0, s1, half - 0.2, y)
    }
    for (const d of [-4.5, 4.5]) ctx.field.add(...span.at(post + inward * 4.4, y - 1.6, d), '#ffb45e', 9, 9)
    for (const side of [-1, 1]) obelisk(ctx, span, post, side * (half + 1), y, water, far)
  }

  for (const side of [-1, 1]) {
    const d = side * (half - 0.1)
    railing(ctx, span, { s0: 1, s1: length - 1, d, height: (s) => height(s) + 0.1, posts: 3.2, post: 0.09, top: 1.15, rails: [[0.16, 0.04], [0.86, 0.03], [1.16, 0.07]], bars: 0.32, colour: IRON, far })
    blockLine(ctx, span, 0, length, d, 0.4)
    for (const s of [length * 0.36, length * 0.64]) doubleLamp(ctx, span, s, side * (half - 0.45), height(s) + 0.14)
  }
}

function doubleLamp(ctx, span, s, d, y) {
  const base = span.at(s, y, d)
  bar(ctx.metal, base, [base[0], y + 4.7, base[2]], 0.055, IRON)
  bar(ctx.metal, span.at(s - 0.75, y + 4.45, d), span.at(s + 0.75, y + 4.45, d), 0.03, IRON)
  for (const ds of [-0.75, 0.75]) globe(ctx, span.at(s + ds, y + 4.75, d), 13)
}

function globe(ctx, [x, y, z], power) {
  ctx.glow.add(new THREE.CylinderGeometry(0.2, 0.11, 0.3, 6), new THREE.Matrix4().makeTranslation(x, y, z), [5.2, 3.6, 1.8])
  ctx.metal.add(new THREE.ConeGeometry(0.25, 0.16, 6), new THREE.Matrix4().makeTranslation(x, y + 0.23, z), IRON)
  ctx.field.add(x, y, z, '#ffc98a', power, 15)
}

function obelisk(ctx, span, s, d, y, water, far) {
  const box = (half, y0, y1, colour = STONE) => ctx.plaster.box(span, s - half, s + half, y0, y1, d - half, d + half, colour, { back: true })
  box(1.45, water - 1, y - 0.2)
  box(1.6, y - 0.2, y + 0.05)
  box(1.15, y + 0.05, y + 1.25)
  box(1.0, y + 1.25, y + 1.5)
  ctx.snow.box(span, s - 1.1, s + 1.1, y + 1.25, y + 1.31, d - 1.1, d + 1.1, SNOW, { back: true })
  // Tapered shaft with a pointed cap.
  const [y0, y1, w0, w1] = [y + 1.5, y + OBELISK - 0.9, 0.72, 0.46]
  const corner = (half, h, i) => span.at(s + [-1, 1, 1, -1][i] * half, h, d + [-1, -1, 1, 1][i] * half)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const [ds, dd] = [[0, -1], [1, 0], [0, 1], [-1, 0]][i]
    const n = (up) => [span.r[0] * ds + span.n[0] * dd, up, span.r[1] * ds + span.n[1] * dd]
    ctx.plaster.poly([corner(w0, y0, i), corner(w0, y0, j), corner(w1, y1, j), corner(w1, y1, i)], n(0.04), PALE)
    ctx.plaster.poly([corner(w1, y1, i), corner(w1, y1, j), span.at(s, y + OBELISK, d)], n(0.6), PALE)
    // Garland net: lines up each edge and a zigzag over each face.
    ctx.bulbs.line([corner(w0 + 0.04, y0, i), corner(w1 + 0.04, y1, i), span.at(s, y + OBELISK + 0.05, d)], 0.2, WARM.map((c) => c * 0.6), 0.04, 0.2)
    const zigzag = steps(0, 1, 12).map((t, k) => {
      const [w, h] = [w0 + (w1 - w0) * t + 0.05, y0 + (y1 - y0) * t]
      const [p, q] = [corner(w, h, i), corner(w, h, j)]
      return k % 2 ? q : p
    })
    ctx.bulbs.line(zigzag, 0.24, WARM.map((c) => c * 0.4), 0.035, 0.2)
  }
  // Four lanterns on iron arms.
  const h = y + 5.3
  for (const [ds, dd] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!far) bar(ctx.metal, span.at(s + ds * 0.5, h - 0.35, d + dd * 0.5), span.at(s + ds * 1.15, h - 0.2, d + dd * 1.15), 0.045, IRON)
    globe(ctx, span.at(s + ds * 1.15, h, d + dd * 1.15), 7)
  }
  ctx.field.add(...span.at(s, y + 7, d), '#ff9f45', 6, 8)
  const [x, , z] = span.at(s, 0, d)
  ctx.colliders.push({ x, z, r: 1.7 })
}
