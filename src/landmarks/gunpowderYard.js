import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { slope, stain, wound } from './classic.js'

const GREY = stain('#77726a', 1.7)
const SNOW = rgb('#c9d2e0')

// The map has a building with a bent outline here. A winter photo shows a timber pergola in its place.
const INNER = [[-219.1, 95.4], [-219, 92.8], [-218.7, 89.8], [-218, 87.2], [-215.4, 84.1], [-212.2, 80.8], [-208.8, 77.4]]
const OUTER = [[-223.7, 95.4], [-224, 91.9], [-223.8, 89.9], [-222.6, 85.9], [-218.2, 80.3], [-213.2, 78.2], [-207.6, 75.8]]
/** Both leaves of the gate stand open. The first point of each is its post. */
const GATE = [[[-197.1, 75.3], [-196.6, 77.3]], [[-198.4, 72.5], [-199.3, 70.9]]]

/** Yard in front of the Gunpowder Cellar: a pergola, an open gate and a heap of snow. */
export function yard(ctx, site) {
  const near = !site.far
  pergola(ctx, site, near)
  for (const [a, b] of GATE) {
    leaf(ctx, site, a, b, near)
    ctx.colliders.push({ ring: strip(a, b, 0.12) })
  }
  heap(ctx, site, [-217.2, 95.4], near)
}

/** Narrow outline around a line. */
function strip(a, b, half) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [nx, nz] = [(-(b[1] - a[1]) / l) * half, ((b[0] - a[0]) / l) * half]
  return wound([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]])
}

function post(ctx, [x, z], y0, y1, half = 0.09) {
  const wall = wallOf([[x - half, z + half], [x + half, z + half]], 0)
  ctx.wood.box(wall, 0, 2 * half, y0, y1, -half * 2 * Math.sign(wall.n[1]), 0, GREY, { back: true })
}

/** Beam between two points, with snow on top. */
function beam(ctx, a, b, y0, y1, half = 0.07) {
  const wall = wallOf([a, b], 0)
  ctx.wood.box(wall, 0, wall.length, y0, y1, -half, half, GREY, { back: true })
  ctx.snow.box(wall, 0, wall.length, y1, y1 + 0.08, -half, half, SNOW, { back: true })
}

function pergola(ctx, site, near) {
  const floor = site.ground(-212, 90)
  const top = floor + 2.6
  for (const line of [INNER, OUTER]) line.forEach((p, i) => {
    post(ctx, p, Math.min(site.ground(...p), floor) - 0.3, top)
    ctx.colliders.push({ x: p[0], z: p[1], r: 0.16 })
    const q = line[i + 1]
    if (!q) return
    beam(ctx, p, q, top, top + 0.18)
    if (!near) return
    // Braces from the posts to the beam.
    const wall = wallOf([p, q], 0)
    const L = wall.length
    const n = [wall.n[0], 0, wall.n[1]]
    for (const [s, way] of [[0, 1], [L, -1]]) for (const sign of [1, -1]) {
      ctx.wood.poly([[s, top - 0.75], [s, top - 0.6], [s + way * 0.62, top], [s + way * 0.76, top]].map(([u, y]) => wall.at(u, y, 0.04 * sign)), n.map((v) => v * sign), GREY)
    }
  })
  INNER.forEach((p, i) => {
    const [a, b] = [INNER[i + 1], OUTER[i + 1]]
    const count = a ? (near ? 4 : 1) : 1
    for (let k = 0; k < count; k++) {
      const mix = (u, v) => (v ? [u[0] + ((v[0] - u[0]) * k) / count, u[1] + ((v[1] - u[1]) * k) / count] : u)
      beam(ctx, mix(p, a), mix(OUTER[i], b), top + 0.18, top + 0.32, 0.05)
    }
  })
  OUTER.slice(1).forEach((b, i) => {
    leaf(ctx, site, OUTER[i], b, near, 1)
    ctx.colliders.push({ ring: strip(OUTER[i], b, 0.1) })
  })
}

/** Picket fence between two posts. The boards have pointed tops with snow. */
function leaf(ctx, site, a, b, near, height = 1.4) {
  const wall = wallOf([a, b], 0)
  const L = wall.length
  const g = Math.max(site.ground(...a), site.ground(...b))
  const n = [wall.n[0], 0, wall.n[1]]
  for (const y of [0.35, height - 0.35]) ctx.wood.box(wall, 0, L, g + y, g + y + 0.1, -0.06, -0.01, GREY, { back: true })
  for (const p of [a, b]) {
    post(ctx, p, g - 0.5, g + height + 0.12, 0.08)
    if (near) ctx.snow.add(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(p[0], g + height + 0.1, p[1]), SNOW)
  }
  if (!near) {
    for (const sign of [1, -1]) ctx.wood.poly([[0, 0.05], [L, 0.05], [L, height], [0, height]].map(([s, y]) => wall.at(s, g + y, 0.01 * sign)), n.map((v) => v * sign), GREY)
    return
  }
  const count = Math.max(2, Math.floor(L / 0.17))
  for (let k = 0; k < count; k++) {
    const [s0, s1] = [((k + 0.12) * L) / count, ((k + 0.88) * L) / count]
    const m = (s0 + s1) / 2
    for (const sign of [1, -1]) {
      ctx.wood.poly([[s0, -0.1], [s1, -0.1], [s1, height - 0.06], [m, height], [s0, height - 0.06]].map(([s, y]) => wall.at(s, g + y, 0.012 * sign)), n.map((v) => v * sign), GREY)
      ctx.snow.poly([[s0, height - 0.06], [m, height], [s1, height - 0.06], [m, height + 0.05]].map(([s, y]) => wall.at(s, g + y, 0.014 * sign)), n.map((v) => v * sign), SNOW)
    }
  }
}

function heap(ctx, site, [x, z], near) {
  const g = site.ground(x, z)
  const parts = near ? 10 : 5
  const levels = [[1.35, -0.1], [0.95, 0.42], [0.45, 0.78], [0, 0.88]]
  const at = (k, [r, y]) => {
    const a = (k / parts) * Math.PI * 2
    const bump = 1 + 0.18 * Math.sin(a * 3 + r * 4)
    return [x + Math.cos(a) * r * bump * 1.3, g + y, z + Math.sin(a) * r * bump]
  }
  for (let i = 1; i < levels.length; i++) for (let k = 0; k < parts; k++) {
    const points = [at(k, levels[i - 1]), at(k + 1, levels[i - 1]), at(k + 1, levels[i])]
    slope(ctx.snow, levels[i][0] ? [...points, at(k, levels[i])] : points, SNOW)
  }
}
