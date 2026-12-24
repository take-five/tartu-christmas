import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { blockLine, railing } from './parts/railing.js'
import { kerbedRoad } from './parts/road.js'
import { bar, spanOf, steps, sweep, waterOf } from './parts/span.js'

// Concrete beam bridge with three spans. The beam is deeper over the two pairs of piers.
export const ids = [730849785]
const CONCRETE = rgb('#a6a39b')
const RAIL = rgb('#5d7894')
const GREY = rgb('#9da2a8')

const shape = (site) => spanOf(site, { camber: 1.9, half: 6.9 })
export const deck = (site) => shape(site).deck

export function build(ctx, site) {
  const { far } = site
  const span = shape(site)
  const { height, length, half } = span
  const water = waterOf(site)
  kerbedRoad(ctx, span, { walk: 2.2, thickness: 0.35, colour: CONCRETE, far })

  const piers = [length * 0.31, length * 0.69]
  const path = steps(0, length, far ? 12 : 48).map((s) => [s, height(s) - 0.35])
  const beam = (i) => 0.55 + 1.1 * Math.max(0, 1 - Math.min(...piers.map((p) => Math.abs(path[i][0] - p))) / 13) ** 2
  sweep(ctx.plaster, span, path, { below: beam, d0: -half + 1.5, d1: half - 1.5, colour: CONCRETE })
  for (const p of piers) {
    for (const side of [-1, 1]) {
      // The piers lean outwards towards the beam.
      const top = height(p) - 1.6
      const at = (ds, y, d) => span.at(p + ds, y, side * d)
      const [low, high] = [[1.3, 3.1], [2.2, 4.4]]
      const r = [span.r[0], 0, span.r[1]]
      const n = [span.n[0] * side, 0, span.n[1] * side]
      for (const ds of [-0.6, 0.6]) ctx.plaster.poly([at(ds, water - 1, low[0]), at(ds, water - 1, low[1]), at(ds, top, high[1]), at(ds, top, high[0])], r.map((c) => c * Math.sign(ds)), CONCRETE)
      for (const [k, sign] of [[0, -1], [1, 1]]) ctx.plaster.poly([at(-0.6, water - 1, low[k]), at(0.6, water - 1, low[k]), at(0.6, top, high[k]), at(-0.6, top, high[k])], n.map((c) => c * sign), CONCRETE)
    }
  }
  for (const [s0, s1] of [[-2, 1.5], [length - 1.5, length + 2]]) ctx.plaster.box(span, s0, s1, water - 1, height((s0 + s1) / 2) - 0.3, -half, half, CONCRETE, { back: true })

  for (const side of [-1, 1]) {
    const d = side * (half - 0.12)
    railing(ctx, span, { s0: 0.3, s1: length - 0.3, d, height: (s) => height(s) + 0.14, posts: 2.4, post: 0.06, top: 1.12, rails: [[0.16, 0.03], [0.5, 0.02], [0.84, 0.03], [1.14, 0.06]], bars: 0.6, colour: RAIL, far })
    // The pavement is only 1.2 m wide between the railing and the guard rail of the road.
    blockLine(ctx, span, 0, length, d, 0.12)
    for (const t of [0.04, 0.27, 0.5, 0.73, 0.96]) lamp(ctx, span, t * length, d - side * 0.25, side, far)
  }
}

/** Tall pointed post with a curved bracket and a hanging lantern over the road. */
function lamp(ctx, span, s, d, side, far) {
  const y = span.height(s) + 0.14
  const [x, , z] = span.at(s, 0, d)
  bar(ctx.metal, [x, y, z], [x, y + 6.2, z], 0.07, GREY)
  bar(ctx.metal, [x, y + 6.2, z], [x, y + 8.2, z], 0.035, GREY)
  const arm = (reach, h) => span.at(s, y + h, d - side * reach)
  bar(ctx.metal, arm(0, 6.1), arm(1.5, 5.95), 0.03, GREY)
  if (!far) steps(0, 1, 4).slice(1).forEach((t, i) => bar(ctx.metal, arm(1.4 * Math.sin(i / 4 * Math.PI / 2), 4.9 + 1.0 * (1 - Math.cos(i / 4 * Math.PI / 2))), arm(1.4 * Math.sin(t * Math.PI / 2), 4.9 + 1.0 * (1 - Math.cos(t * Math.PI / 2))), 0.02, GREY))
  const [gx, gy, gz] = arm(1.5, 5.6)
  const m = new THREE.Matrix4().makeTranslation(gx, gy, gz)
  ctx.glow.add(new THREE.SphereGeometry(0.19, 8, 6), m, [5.6, 3.7, 1.7])
  ctx.metal.add(new THREE.CylinderGeometry(0.07, 0.26, 0.24, 8), m.clone().setPosition(gx, gy + 0.2, gz), GREY)
  ctx.field.add(gx, gy - 0.1, gz, '#ffc27a', 34, 18)
  ctx.colliders.push({ x, z, r: 0.2 })
}
