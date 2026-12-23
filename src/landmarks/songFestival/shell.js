import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt } from '../parts/building.js'
import { bar } from '../parts/span.js'
import { F, GLASS, STEEL, WHITE } from './frame.js'

const BOARDS = rgb('#7a5a49')
const JOINT = rgb('#a39a92')
const HEAD = rgb('#2f3438')

// An ellipse seen from above. The heights are a fit to 1500 points of the laser scan, which are 0.13 m from it on average.
const [HALF_U, HALF_T, MIDDLE] = [28.4, 21, 1]
const THICK = 0.25
const TUBE = 0.62
export const roofAt = (u, t) => 19.03 + 0.006 * u + 0.357 * t + 0.01294 * t * t - 0.00327 * u * u
const slope = (u, t) => [0.006 - 0.00654 * u, 0.357 + 0.02588 * t]
const place = (share, angle, grow = 0) => [Math.cos(angle) * (HALF_U + grow) * share, MIDDLE + Math.sin(angle) * (HALF_T + grow) * share]
/** Place on the edge of the roof at a distance from its axis. `side` is 1 towards the audience. */
export const edgeAt = (u, side) => MIDDLE + side * HALF_T * Math.sqrt(1 - (u / HALF_U) ** 2)

/** The roof is a saddle: it rises to the audience, and its sides hang down. */
export function shell(ctx, far) {
  const [rounds, sides] = far ? [4, 20] : [9, 56]
  const angle = (i) => (i / sides) * Math.PI * 2
  const normal = ([u, t], sign) => {
    const [a, b] = slope(u, t)
    const k = Math.hypot(a, b, 1) * sign
    const [x, , z] = [0, 1, 2].map((i) => -a * [F.r[0], 0, F.r[1]][i] - b * [F.n[0], 0, F.n[1]][i])
    return [x / k, 1 / k, z / k]
  }
  /** `poly` takes one normal, and the roof must look round. */
  const smooth = (builder, places, sign, colour) => {
    const from = builder.normal.length
    builder.poly(places.map(([u, t]) => F.at(u, roofAt(u, t) + THICK * sign, t)), normal(places[0], sign), colour)
    builder.normal.splice(from, places.length * 3, ...places.flatMap((p) => normal(p, sign)))
  }
  for (let k = 0; k < rounds; k++) for (let i = 0; i < sides; i++) {
    const cell = [place(k / rounds, angle(i)), place((k + 1) / rounds, angle(i)), place((k + 1) / rounds, angle(i + 1)), place(k / rounds, angle(i + 1))].slice(k ? 0 : 1)
    if (!k) cell[2] = [0, MIDDLE]
    smooth(ctx.snow, cell, 1, SNOW)
    smooth(ctx.paint, cell, -1, BOARDS)
  }
  rim(ctx, far)
  if (far) return
  joints(ctx)
  walkway(ctx)
  projectors(ctx)
}

/** White steel tube around the roof. */
function rim(ctx, far) {
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => {
    const [u, t] = place(1, (i / 48) * Math.PI * 2)
    return new THREE.Vector3(...F.at(u, roofAt(u, t), t))
  }), true)
  ctx.metal.add(new THREE.TubeGeometry(curve, far ? 24 : 80, TUBE, far ? 5 : 10, true), new THREE.Matrix4(), WHITE)
}

/** Thin rods hold the boards of the ceiling. */
function joints({ paint }) {
  const strip = (points, [du, dt]) => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const at = ([u, t], k) => F.at(u + du * k, roofAt(u, t) - THICK - 0.03, t + dt * k)
      paint.poly([at(a, -1), at(b, -1), at(b, 1), at(a, 1)], [0, -1, 0], JOINT)
    }
  }
  const line = (from, to, at) => Array.from({ length: 9 }, (_, i) => at(from + ((to - from) * i) / 8))
  for (let u = -25.2; u < 26; u += 2.1) strip(line(edgeAt(u, -1) + 0.6, edgeAt(u, 1) - 0.6, (t) => [u, t]), [0.03, 0])
  for (let t = -17.5; t < 21; t += 1.75) {
    const half = HALF_U * Math.sqrt(1 - ((t - MIDDLE) / HALF_T) ** 2) - 0.7
    strip(line(-half, half, (u) => [u, t]), [0, 0.018])
  }
}

/** A ladder with a handrail goes up the middle of the roof. */
function walkway({ metal }) {
  const at = (t, h) => F.at(0, roofAt(0, t) + THICK + h, t)
  for (let t = -18; t < 21; t += 1.95) {
    bar(metal, at(t, 0), at(t, 1), 0.03, WHITE)
    for (const h of [0.5, 1]) bar(metal, at(t, h), at(t + 1.95, h), 0.025, WHITE)
  }
}

/** Projectors for concerts stand on short arms along the front edge. They are dark. */
function projectors({ metal }) {
  for (const deg of [44, 52, 58, 66, 72, 77, 83, 90, 96, 101, 107, 113, 122, 130, 137]) {
    const a = (deg * Math.PI) / 180
    const [[u0, t0], [u1, t1]] = [place(1, a), place(1, a, 1.7)]
    const y = roofAt(u0, t0)
    bar(metal, F.at(u0, y + 0.5, t0), F.at(u1, y + 1, t1), 0.04, STEEL)
    metal.box(F, u1 - 0.22, u1 + 0.22, y + 0.85, y + 1.2, t1 - 0.12, t1 + 0.12, HEAD, { back: true })
  }
}

// From photos: four steel posts, and a truss with a platform between the two on each side.
const POSTS = [[25.6, 9.8, 7.4], [25.2, -4, 8.7]]
export const posts = [-1, 1].flatMap((side) => POSTS.map(([u, t]) => [u * side, t]))

export function supports(ctx, far) {
  for (const side of [-1, 1]) {
    const [front, back] = POSTS.map(([u, t, y]) => ({ u: u * side, t, y, top: roofAt(u, t) - THICK }))
    for (const { u, t, y, top } of [front, back]) {
      columnAt(ctx.metal, F.at(u, y, t), top, 0.36, STEEL, far ? 5 : 12)
      ctx.metal.box(F, u - 0.55, u + 0.55, top - 0.75, top - 0.6, t - 0.55, t + 0.55, STEEL, { back: true })
      if (!far) ctx.plaster.box(F, u - 0.6, u + 0.6, y - 0.4, y + 0.35, t - 0.6, t + 0.6, WHITE, { back: true })
      const [x, , z] = F.at(u, 0, t)
      ctx.colliders.push({ x, z, r: 0.6, y0: -99 })
    }
    if (far) continue
    const at = ({ u, t }, y, k = 0) => F.at(u + k, y, t)
    for (const k of [-0.5, 0.5]) {
      for (const [a, b] of [[10.8, 11.3], [13.6, 14.4]]) bar(ctx.metal, at(front, a + 0.6, k), at(back, b, k), 0.07, STEEL)
      bar(ctx.metal, at(front, 11.4, k), at(back, 14.4, k), 0.05, STEEL)
      bar(ctx.metal, at(front, 14.2, k), at(back, 11.3, k), 0.05, STEEL)
      for (let y = 9; y < 17; y += 1.1) bar(ctx.metal, F.at(front.u + k * 1.6, y, front.t - 0.7), F.at(front.u + k * 1.6, y, front.t + 0.7), 0.03, STEEL)
    }
    // Lamps for the steps. Photos show lamps on the posts, but not whether they are lit on a winter evening.
    ctx.glow.box(F, front.u - 0.35 * side - 0.2, front.u - 0.35 * side + 0.2, 13, 13.3, front.t + 0.35, front.t + 0.5, GLASS, { back: true })
  }
}
