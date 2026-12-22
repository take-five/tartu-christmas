import * as THREE from 'three'
import { gable } from '../city/facade.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { across, axisFrame, band, bars, boxRing, finial, hipRoof, inset, loft, lowest, mirrored, plain, saddleRoof, wallsOf } from './masonry.js'

export const ids = [30233963]

const WHITE = rgb('#e6e2d6')
const TRIM = rgb('#f3f0e8')
// The white paint has come off the corners and shows an older green coat.
const WORN = rgb('#aebb9c')
const ROOF = rgb('#5d4a42')
const RUST = rgb('#7a4a38')
const DOOR = rgb('#5a3320')
const IRON = rgb('#2f3a3c')
const FRAME = rgb('#e9e8e2')

// Metres along the church from the tower front in the west. Body heights are
// from the LOD2 model. The model has no spire, so its height is from a photo.
const TOWER = { s0: 0.1, size: 7.6, belfry: 14.1, top: 21.4, tip: 30.4 }
const BODY = { s0: 7.4, s1: 31.1, half: 11.9, d: -0.2, eave: 8.1 }

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const random = rng(site.id)
  const near = !site.far
  const base = site.ground(-24.7, -271.9)
  const frame = axisFrame([-24.9, -272.3], [0.985, -0.172], base)
  const c = { ctx, near, random, base, low: lowest(site) - base, frame }
  body(c)
  dome(c)
  tower(c)
  const sides = [[mirrored(frame), -19, 14.5], [frame, 19, 14.5], [across(frame), 0.2, 33.5]]
  for (const [wall, s, d] of sides) for (const ds of [-6, 6]) ctx.field.add(...wall.at(s + ds, 3.2, d), '#ffc489', 9, 11)
  for (const [s, y, d] of [[-3, 3.4, 0], [-3.4, 11, 0], [3.8, 11, 7.6], [3.8, 11, -7.6], [-2.5, 18, 0], [3.8, 18, 6.4], [3.8, 18, -6.4]]) ctx.field.add(...frame.at(s, y, d), '#ffc489', 12, 10)
}

function round(c, wall, s, y, w, h, light = c.random() < 0.6 ? c.random.range(0.35, 0.7) : 0.03) {
  const o = { s, y, w, h, kind: 'round' }
  inset(c.ctx, wall, o, { light, rim: TRIM, width: 0.24, depth: 0.14, seed: c.random(), near: c.near })
  if (c.near) bars(c.ctx, wall, o, FRAME, 3, 4)
}

/** Round window under the cornice. */
function oculus({ ctx, near }, wall, s, y, r) {
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(...wall.at(s, y, 0.04))
  ctx.paint.add(new THREE.CircleGeometry(r, near ? 16 : 8), m, IRON)
  if (near) ctx.plaster.add(new THREE.TorusGeometry(r + 0.1, 0.12, 4, 18), m, TRIM)
}

function door({ ctx, near }, wall, s, w, h, colour) {
  inset(ctx, wall, { s, y: 0.75, w, h, kind: 'round' }, { fill: colour, builder: ctx.wood, rim: TRIM, width: 0.3, depth: 0.16, near })
  if (!near) return
  ctx.paint.box(wall, s - 0.03, s + 0.03, 0.75, 0.75 + h, 0.03, 0.07, IRON)
  ctx.paint.box(wall, s - w / 2, s + w / 2, 0.7 + h, 0.8 + h, 0.03, 0.08, TRIM)
  for (let k = 0; k < 4; k++) ctx.plaster.box(wall, s - 1.7 - (3 - k) * 0.12, s + 1.7 + (3 - k) * 0.12, -0.3, 0.72 - k * 0.2, 0, 0.5 + k * 0.32, rgb('#8d8983'), { topColour: rgb('#b9bfc9') })
}

function body(c) {
  const { ctx, base, low, frame, near } = c
  const { s0, s1, half, d, eave } = BODY
  const ring = boxRing(frame, s0, s1, d - half, d + half)
  const walls = wallsOf(ring, base)
  walls.forEach((wall, i) => {
    const mid = wall.length / 2
    plain(ctx.plaster, wall, 0, wall.length, low, 0.5, rgb('#8a857c'), 0.08)
    plain(ctx.plaster, wall, 0, wall.length, 0.5, eave, WHITE)
    if (near) for (const s of [0.45, 5.4, wall.length - 5.4, wall.length - 0.45]) {
      if (i === 3 && Math.abs(s - mid) < 8) continue
      ctx.plaster.box(wall, s - 0.45, s + 0.45, 0.5, eave - 0.9, 0, 0.14, TRIM)
      plain(ctx.plaster, wall, s - 0.26, s + 0.26, 1.2, eave - 1.6, WORN, 0.15)
    }
    if (i === 3) {
      // The tower covers the middle of the west wall. A door is on each side of it.
      for (const s of [3.6, wall.length - 3.6]) {
        door(c, wall, s, 1.5, 2.4, IRON)
        oculus(c, wall, s, 5.6, 0.45)
      }
      return
    }
    // Shallow portico: three windows under a pediment.
    const front = { ...wall, at: (s, y, out = 0) => wall.at(s, y, out + 0.35) }
    ctx.plaster.box(wall, mid - 5.6, mid + 5.6, low, eave, 0, 0.35, WHITE)
    for (const s of [-3.3, 0, 3.3]) round(c, front, mid + s, 1.9, 1.35, 2.7)
    for (const s of [2.9, wall.length - 2.9]) round(c, wall, s, 1.9, 1.3, 2.5)
    if (near) for (const s of [-5.1, -1.65, 1.65, 5.1]) ctx.plaster.box(front, mid + s - 0.32, mid + s + 0.32, 0.5, eave - 0.9, 0, 0.16, TRIM)
    gable(ctx, wall, mid, 11.8, eave + 0.45, 2.1, 0.6, WHITE, TRIM)
    oculus(c, { ...wall, at: (s, y, out = 0) => wall.at(s, y, out + 0.38) }, mid, eave + 1.25, 0.4)
    saddleRoof(ctx.roof, wall, mid, 12, eave + 0.75, 2.2, -8.5, 0.6, ROOF)
  })
  band(ctx.plaster, ring, base, [[0, eave - 0.95], [0.14, eave - 0.85], [0.14, eave - 0.6], [0.06, eave - 0.55], [0.1, eave - 0.1], [0.5, eave + 0.2], [0.55, eave + 0.45]], TRIM)
  hipRoof(ctx, ring, base + eave + 0.4, 0.16, ROOF, { over: 0.5 })
}

/** Wide low dome on an octagonal drum, with a small turret on each diagonal. */
function dome(c) {
  const { ctx, frame, near } = c
  const [s, d, sides] = [18.9, -0.2, 8]
  const ring = (r, y) => Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2
    return frame.at(s + Math.cos(a) * r, y, d + Math.sin(a) * r)
  })
  loft(ctx.plaster, [ring(5.6, 8.4), ring(5.6, 13.0)], WHITE)
  loft(ctx.plaster, [ring(5.7, 12.6), ring(5.95, 13.0), ring(6.05, 13.4), ring(5.6, 13.45)], TRIM)
  loft(ctx.metal, [[5.9, 13.4], [5.75, 14.5], [5.2, 16.0], [4.2, 17.4], [2.8, 18.6], [1.1, 19.3]].map(([r, y]) => ring(r, y)), ROOF)
  loft(ctx.metal, [[1.0, 19.2], [0.8, 19.9], [1.05, 20.3], [0.85, 20.9], [0.2, 21.5], [0.08, 22.0]].map(([r, y]) => ring(r, y)), RUST)
  const [x, y, z] = frame.at(s, 22, d)
  finial(ctx, x, y, z, 0.16, 1.1, Math.PI / 2)
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2
    const [cos, sin] = [Math.cos(a), Math.sin(a)]
    const n = [frame.r[0] * cos + frame.n[0] * sin, frame.r[1] * cos + frame.n[1] * sin]
    const r = [-n[1], n[0]]
    const reach = 5.6 * Math.cos(Math.PI / sides)
    const face = { r, n, at: (t, h, out = 0) => {
      const [px, py, pz] = frame.at(s + cos * (reach + out), h, d + sin * (reach + out))
      return [px + r[0] * t, py, pz + r[1] * t]
    } }
    if (k % 2 === 0) round(c, face, 0, 9.4, 1.4, 1.9)
    else {
      const centre = (radius, h) => Array.from({ length: 6 }, (_, i) => {
        const b = (i / 6) * Math.PI * 2
        return frame.at(s + cos * 6.6 + Math.cos(b) * radius, h, d + sin * 6.6 + Math.sin(b) * radius)
      })
      loft(ctx.plaster, [centre(1.15, 8), centre(1.15, 12.4), centre(1.35, 12.7)], WHITE)
      loft(ctx.metal, [centre(1.35, 12.7), centre(1.15, 13.5), centre(0.6, 14.1), centre(0.16, 14.5), centre(0.05, 15.6)], RUST)
      const top = frame.at(s + cos * 6.6, 15.4, d + sin * 6.6)
      finial(ctx, ...top, 0.13, near ? 0.6 : 0, Math.PI / 2)
    }
  }
}

function tower(c) {
  const { ctx, base, low, frame, near } = c
  const { s0, size, belfry, top, tip } = TOWER
  const middle = s0 + size / 2
  const tier = (half, cut) => (y) => [[-half + cut, half], [half - cut, half], [half, half - cut], [half, -half + cut], [half - cut, -half], [-half + cut, -half], [-half, -half + cut], [-half, half - cut]]
    .map(([s, d]) => frame.at(middle + s, y, d))
  const stages = [
    { half: 3.8, cut: 1.1, y0: low, y1: 8.4 },
    { half: 3.5, cut: 1.0, y0: 8.4, y1: belfry },
    { half: 2.75, cut: 0.75, y0: belfry, y1: top },
  ]
  stages.forEach(({ half, cut, y0, y1 }, level) => {
    const ring = tier(half, cut)
    loft(ctx.plaster, [ring(y0), ring(y1)], WHITE)
    const wide = (grow) => tier(half + grow, cut + grow * 0.4)
    loft(ctx.plaster, [wide(0)(y1 - 0.8), wide(0.12)(y1 - 0.7), wide(0.15)(y1 - 0.35), wide(0.4)(y1 - 0.1), wide(0.45)(y1 + 0.12)], TRIM)
    const next = stages[level + 1]
    if (next) loft(ctx.metal, [wide(0.45)(y1 + 0.12), tier(next.half, next.cut)(y1 + 0.75)], ROOF)
    if (near && level) loft(ctx.plaster, [wide(0.1)(y0 + 0.7), wide(0.12)(y0 + 1.5), wide(0)(y0 + 1.6)], TRIM)

    // Faces: west, north, east, south. The body hides the east face of the lowest stage.
    const views = [
      { r: [frame.n[0], frame.n[1]], n: [-frame.r[0], -frame.r[1]], at: (s, y, o = 0) => frame.at(middle - half - o, y, s) },
      { r: frame.r, n: frame.n, at: (s, y, o = 0) => frame.at(middle + s, y, half + o) },
      { r: [-frame.n[0], -frame.n[1]], n: frame.r, at: (s, y, o = 0) => frame.at(middle + half + o, y, -s) },
      { r: [-frame.r[0], -frame.r[1]], n: [-frame.n[0], -frame.n[1]], at: (s, y, o = 0) => frame.at(middle - s, y, -half - o) },
    ]
    views.forEach((wall, i) => {
      if (level === 0) {
        if (i === 2) return
        if (i === 0) door(c, wall, 0, 1.7, 2.6, DOOR)
        else {
          round(c, wall, 0, 1.6, 1.3, 2.1)
          oculus(c, wall, 0, 5.9, 0.5)
        }
        // Broad stone courses.
        if (near) for (let y = 1.2; y < 7.2; y += 0.62) for (const [a, b] of [[-2.65, -1.2], [1.2, 2.65]]) plain(ctx.plaster, wall, a, b, y, y + 0.07, rgb('#a29e92'), 0.012)
        return
      }
      if (level === 1) round(c, wall, 0, 10.3, 1.25, 1.75)
      else {
        inset(ctx, wall, { s: 0, y: belfry + 1.7, w: 1.45, h: 2.7, kind: 'round' }, { light: 0.25, rim: TRIM, width: 0.26, depth: 0.2, near })
        if (near) ctx.paint.box(wall, -0.72, 0.72, belfry + 2.5, belfry + 2.58, 0.04, 0.1, rgb('#4c7a5c'))
      }
      if (near) for (const s of [-1, 1]) {
        const at = s * (half - cut - 0.3)
        ctx.plaster.box(wall, at - 0.28, at + 0.28, y0 + 1.6, y1 - 0.8, 0, 0.12, TRIM)
      }
    })
    if (!near) return
    // Worn panels on the cut corners.
    const corner = tier(half + 0.02, cut)
    for (const i of [1, 3, 5, 7]) {
      const [a, b] = [corner(0)[i], corner(0)[(i + 1) % 8]]
      const mix = (t, y) => [a[0] + (b[0] - a[0]) * t, base + y, a[2] + (b[2] - a[2]) * t]
      const [cx, , cz] = frame.at(middle, 0, 0)
      const out = [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz]
      const length = Math.hypot(...out)
      ctx.plaster.poly([mix(0.18, y0 + 1.8 - Math.min(0, y0)), mix(0.82, y0 + 1.8 - Math.min(0, y0)), mix(0.82, y1 - 1.1), mix(0.18, y1 - 1.1)], out.map((v) => v / length), WORN)
    }
  })
  // Bell-shaped cap and a thin needle.
  const cap = (r, y) => tier(r, r * 0.42)(y)
  loft(ctx.metal, [cap(3.2, top + 0.12), cap(2.95, top + 0.9), cap(2.2, top + 1.9), cap(1.05, top + 2.6), cap(0.55, top + 3.0), cap(0.5, top + 3.6), cap(0.36, top + 3.9), cap(0.05, tip - 1.4)], RUST)
  finial(ctx, ...frame.at(middle, tip - 1.5, 0), 0.2, 1.1, Math.PI / 2)
}
