import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { ICE, WARM, WHITE } from '../light/Bulbs.js'
import { rng } from '../random.js'
import { FOUNTAIN, LANTERNS, PAVILIONS, RINK, STALLS, heading, place } from './layout.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const lathe = (points, segments = 12) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)

/** Local frame of a prop: s to its right, y up, d to its front. */
function propFrame(u, v, du, dv) {
  const a = heading(du, dv)
  const [x, z] = place(u, v)
  const n = [Math.sin(a), Math.cos(a)]
  return { ...wallFrame([x, z], [n[1], -n[0]], n), angle: a, x, z }
}

const POST = lathe([[0.2, 0], [0.2, 0.12], [0.13, 0.2], [0.13, 0.7], [0.16, 0.76], [0.075, 0.95], [0.055, 2.9], [0.09, 2.95], [0.055, 3.05], [0.05, 3.3], [0.13, 3.42]])
const GLASS = lathe([[0.12, 0], [0.21, 0.42], [0.2, 0.44]], 6)
const CAP = lathe([[0.27, 0], [0.22, 0.08], [0.08, 0.22], [0.03, 0.3], [0.03, 0.42], [0, 0.42]], 6)

export function lantern(ctx, x, z, { colour = '#ffa64d', power = 44 } = {}) {
  ctx.metal.add(POST, at(x, 0, z), IRON)
  ctx.glow.add(GLASS, at(x, 3.44, z), [5.2, 2.9, 1.15])
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    const bar = new THREE.CylinderGeometry(0.012, 0.012, 0.46, 4).rotateX(0.2).translate(0, 0.22, 0.17).rotateY(a)
    ctx.metal.add(bar, at(x, 3.44, z), IRON)
  }
  ctx.metal.add(CAP, at(x, 3.88, z), IRON)
  ctx.snow.add(lathe([[0.27, 0.03], [0.24, 0.12], [0.1, 0.27], [0, 0.33]], 8), at(x, 3.88, z), SNOW)
  ctx.field.add(x, 3.6, z, colour, power, 20)
  ctx.colliders.push({ x, z, r: 0.25 })
}

export function addLanterns(ctx) {
  for (const { u, v } of LANTERNS) lantern(ctx, ...place(u, v))
}

export function addFountain(ctx) {
  const [x, z] = place(FOUNTAIN.u, FOUNTAIN.v)
  const stone = rgb('#8f8779')
  const r = FOUNTAIN.radius
  ctx.plaster.add(lathe([[r, 0], [r, 0.5], [r + 0.12, 0.52], [r + 0.12, 0.7], [r - 0.45, 0.7], [r - 0.45, 0.35]], 48), at(x, 0, z), stone)
  ctx.snow.add(lathe([[r + 0.08, 0.7], [r + 0.02, 0.8], [r - 0.36, 0.8], [r - 0.45, 0.7]], 48), at(x, 0, z), SNOW)
  ctx.snow.add(lathe([[r - 0.4, 0.42], [2, 0.5], [1.1, 0.62], [0, 0.64]], 40), at(x, 0, z), SNOW)
  ctx.plaster.add(lathe([[1.0, 0], [1.0, 0.7], [0.82, 0.8], [0.82, 1.35], [0.9, 1.4], [0.9, 1.5], [0, 1.5]], 28), at(x, 0, z), stone)
  ctx.snow.add(lathe([[0.88, 1.5], [0.8, 1.56], [0, 1.57]], 28), at(x, 0, z), SNOW)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.4
    const [px, pz] = [x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4]
    ctx.glow.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), at(px, 0.6, pz), [4.5, 4.0, 3.2])
    ctx.field.add(px, 0.95, pz, '#ffe0b8', 3.6, 7)
  }
  ctx.colliders.push({ x, z, r: r + 0.15 })
}

/** Position on the oval edge of the rink, `grow` metres outside it. */
export const rinkPoint = (a, grow = 0) => place(RINK.u + Math.cos(a) * (RINK.ru + grow), RINK.v + Math.sin(a) * (RINK.rv + grow))

export function addRink(ctx, scene, iceMaterial) {
  const shape = new THREE.Shape(Array.from({ length: 96 }, (_, i) => {
    const [x, z] = rinkPoint((i / 96) * Math.PI * 2)
    return new THREE.Vector2(x, -z)
  }))
  const ice = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), iceMaterial)
  ice.position.y = 0.07
  ice.receiveShadow = true
  scene.add(ice)

  const count = 64
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2
    // Two entrances: one towards the tree, one towards the town hall.
    if (k < 2 || k > count - 3 || Math.abs(k - count / 2) < 2) continue
    const [ax, az] = rinkPoint(angle, 0.1)
    const [bx, bz] = rinkPoint(((k + 1) / count) * Math.PI * 2, 0.1)
    const length = Math.hypot(bx - ax, bz - az)
    const r = [(bx - ax) / length, (bz - az) / length]
    const wall = wallFrame([ax, az], r, [r[1], -r[0]])
    ctx.paint.box(wall, 0, length, 0, 0.92, -0.04, 0.04, rgb('#d7dbe0'), { back: true })
    ctx.wood.box(wall, 0, length, 0.92, 1.0, -0.09, 0.09, rgb('#9a7650'), { back: true })
    ctx.paint.box(wall, 0, length, 0.08, 0.24, -0.05, 0.05, rgb('#8d2430'), { back: true })
    if (k % 2 === 0) ctx.snow.box(wall, 0, length, 1.0, 1.04, -0.07, 0.07, SNOW, { back: true })
    ctx.bulbs.line([wall.at(0, 0.86, 0.07), wall.at(length / 2, 0.72, 0.07), wall.at(length, 0.86, 0.07)], 0.22, WARM.map((c) => c * 0.7), 0.028)
    ctx.colliders.push({ x: (ax + bx) / 2, z: (az + bz) / 2, r: length / 2 + 0.12 })
    if (k % 6 === 0) ctx.field.add(ax, 1.1, az, '#ffd9a8', 1.8, 6)
  }
}

export function addPavilions(ctx) {
  for (const p of PAVILIONS) {
    const f = propFrame(p.u, p.v, 0, -Math.sign(p.v))
    const [L, W, H, R] = [p.length / 2, p.width / 2, 2.5, 3.9]
    const beam = (a, b, k = 0.05) => {
      const [s, e] = [new THREE.Vector3(...f.at(...a)), new THREE.Vector3(...f.at(...b))]
      const m = new THREE.Matrix4().lookAt(s, e, new THREE.Vector3(0, 1, 0.01)).setPosition(s.clone().add(e).multiplyScalar(0.5))
      ctx.metal.add(new THREE.BoxGeometry(k * 2, k * 2, s.distanceTo(e)), m, rgb('#15181a'))
    }
    const steps = 6
    for (let k = 0; k <= steps; k++) {
      const s = -L + (k / steps) * L * 2
      for (const d of [-W, W]) {
        beam([s, 0, d], [s, H, d])
        beam([s, H, d], [s, R, 0])
      }
      if (k === 0 || k === steps) {
        beam([s, H, -W], [s, H, W])
        if (k) for (const d of [-0.6, 0.6]) beam([s, 0, d], [s, H, d])
      }
    }
    for (const d of [-W, W]) for (const y of [0.1, 1.1, H]) beam([-L, y, d], [L, y, d], 0.035)
    beam([-L, R, 0], [L, R, 0])
    const n = [f.n[0], 0, f.n[1]]
    for (const d of [-W, W]) {
      ctx.pane.poly([f.at(-L, 0, d), f.at(L, 0, d), f.at(L, H, d), f.at(-L, H, d)], n.map((c) => c * Math.sign(d)), [1, 1, 1])
      ctx.pane.poly([f.at(-L, H, d), f.at(L, H, d), f.at(L, R, 0), f.at(-L, R, 0)], [n[0] * Math.sign(d) * 0.57, 0.82, n[2] * Math.sign(d) * 0.57], [1, 1, 1])
      // Only the upper part of the roof keeps snow, because the inside is heated.
      ctx.snow.poly([f.at(-L, 3.3, d * 0.43), f.at(L, 3.3, d * 0.43), f.at(L, R + 0.09, 0), f.at(-L, R + 0.09, 0)], [n[0] * Math.sign(d) * 0.57, 0.82, n[2] * Math.sign(d) * 0.57], SNOW)
      ctx.bulbs.line([f.at(-L, H + 0.05, d * 1.03), f.at(L, H + 0.05, d * 1.03)], 0.22, WARM, 0.032, 0.15)
    }
    for (const s of [-L, L]) {
      ctx.pane.poly([f.at(s, 0, -W), f.at(s, 0, W), f.at(s, H, W), f.at(s, R, 0), f.at(s, H, -W)], [f.r[0] * Math.sign(s), 0, f.r[1] * Math.sign(s)], [1, 1, 1])
      ctx.bulbs.line([f.at(s, H, -W * 1.03), f.at(s, R + 0.05, 0), f.at(s, H, W * 1.03)], 0.22, WARM, 0.032, 0.15)
    }
    // A long table with small trees, candles and gifts.
    ctx.wood.box(f, -L + 0.8, L - 1.6, 0.72, 0.8, -0.5, 0.5, rgb('#9c7348'), { back: true })
    ctx.fabric.box(f, -L + 0.85, L - 1.65, 0.1, 0.72, -0.45, 0.45, rgb('#7a2226'), { back: true })
    const random = rng(p.u * 7 + 3)
    for (let k = 0; k < 9; k++) {
      const [x, , z] = f.at(-L + 1.1 + k * 0.52, 0, random.range(-0.25, 0.25))
      if (k % 3 === 0) ctx.fabric.add(new THREE.ConeGeometry(0.2, 0.62, 9), at(x, 1.12, z), rgb('#20442f'))
      else if (k % 3 === 1) {
        ctx.paint.add(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 8), at(x, 0.92, z), rgb('#efe6d2'))
        ctx.glow.add(new THREE.SphereGeometry(0.03, 6, 6).scale(1, 1.8, 1), at(x, 1.09, z), [9, 4.6, 1.3])
      } else ctx.paint.add(new THREE.BoxGeometry(0.28, 0.2, 0.22), at(x, 0.9, z), rgb(random.pick(['#a3262a', '#c9a14a', '#2f5a44'])))
    }
    for (const s of [-1.9, 0, 1.9]) {
      const [x, , z] = f.at(s, 0, 0)
      ctx.metal.add(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 4), at(x, 3.2, z), IRON)
      ctx.glow.add(new THREE.SphereGeometry(0.11, 12, 10), at(x, 2.55, z), [7, 4.1, 1.8])
      ctx.field.add(x, 2.4, z, '#ffb566', 8, 9)
    }
    for (const s of [-L + 1, 0, L - 1]) {
      const [x, , z] = f.at(s, 0, 0)
      ctx.colliders.push({ x, z, r: 2.1 })
    }
  }
}

export function addStalls(ctx) {
  STALLS.forEach((stall, i) => {
    const f = propFrame(stall.u, stall.v, 0, stall.side)
    const random = rng(100 + i)
    const [W, D] = [1.75, 1.15]
    if (stall.kind === 'tent') tentTop(ctx, f, W, D, rgb(stall.stripe))
    else cabinTop(ctx, f, W, D, rgb(stall.stripe))
    ctx.wood.box(f, -W, W, 0, 0.95, D - 0.35, D - 0.3, rgb('#8a623c'), { back: true })
    ctx.wood.box(f, -W - 0.06, W + 0.06, 0.95, 1.01, D - 0.75, D - 0.18, rgb('#b08455'), { back: true })
    ctx.wood.box(f, -W + 0.1, W - 0.1, 1.35, 1.39, -D + 0.1, -D + 0.45, rgb('#8a623c'), { back: true })
    ctx.wood.box(f, -W + 0.1, W - 0.1, 1.8, 1.84, -D + 0.1, -D + 0.4, rgb('#8a623c'), { back: true })
    goods(ctx, f, stall.goods, W, D, random)
    garland(ctx, f, W, D, stall.kind === 'tent' ? 2.28 : 2.1)
    for (const s of [-0.9, 0.9]) {
      const [x, y, z] = f.at(s, 2.12, 0.15)
      ctx.glow.add(new THREE.SphereGeometry(0.07, 10, 8), at(x, y, z), [8, 4.6, 1.9])
      ctx.metal.add(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 4), at(x, y + 0.25, z), IRON)
    }
    const [lx, , lz] = f.at(0, 0, 0.3)
    ctx.field.add(lx, 1.95, lz, '#ffae5a', 11, 9)
    for (const s of [-0.9, 0.9]) {
      const [x, , z] = f.at(s, 0, 0)
      ctx.colliders.push({ x, z, r: 1.25 })
    }
    ctx.vendors.push({ position: f.at(random.range(-0.5, 0.5), 0, -0.25), angle: f.angle })
  })
}

const post = (ctx, f, s, d, h, colour) => ctx.wood.box(f, s - 0.05, s + 0.05, 0, h, d - 0.05, d + 0.05, colour, { back: true })

/** Striped canvas tent with a pyramid roof and a scalloped edge. */
function tentTop(ctx, f, W, D, stripe) {
  const white = rgb('#e9e2d3')
  const [X, Z, H, P] = [W + 0.25, D + 0.25, 2.4, 3.55]
  for (const s of [-W, W]) for (const d of [-D, D]) post(ctx, f, s, d, H, rgb('#d8cfbd'))
  const peak = f.at(0, P, 0)
  const side = (a, b, normal, count) => {
    for (let k = 0; k < count; k++) {
      const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      const [q0, q1] = [p(k / count), p((k + 1) / count)]
      const colour = k % 2 ? white : stripe
      // The canvas sags: a lower mid point gives the roof a concave line.
      const mid = (q) => f.at(q[0] * 0.45, H + (P - H) * 0.42, q[1] * 0.45)
      const n = [f.r[0] * normal[0] + f.n[0] * normal[1], 1.1, f.r[1] * normal[0] + f.n[1] * normal[1]]
      const l = Math.hypot(...n)
      const unit = n.map((c) => c / l)
      ctx.fabric.poly([f.at(q0[0], H, q0[1]), f.at(q1[0], H, q1[1]), mid(q1), mid(q0)], unit, colour)
      ctx.fabric.poly([mid(q0), mid(q1), peak], unit, colour)
      const lift = ([x, y, z]) => [x, y + 0.045, z]
      if ((k * 7) % 5 < 3) ctx.snow.poly([mid(q0), mid(q1), peak].map(lift), unit, SNOW)
      const m = p((k + 0.5) / count)
      const flat = [f.r[0] * normal[0] + f.n[0] * normal[1], 0, f.r[1] * normal[0] + f.n[1] * normal[1]]
      ctx.fabric.poly([f.at(q0[0], H, q0[1]), f.at(q0[0], H - 0.2, q0[1]), f.at(m[0], H - 0.33, m[1]), f.at(q1[0], H - 0.2, q1[1]), f.at(q1[0], H, q1[1])], flat, colour)
    }
  }
  side([-X, Z], [X, Z], [0, 1], 14)
  side([-X, -Z], [X, -Z], [0, -1], 14)
  side([-X, -Z], [-X, Z], [-1, 0], 10)
  side([X, -Z], [X, Z], [1, 0], 10)
  const back = [f.n[0], 0, f.n[1]]
  for (let k = 0; k < 14; k++) {
    const [a, b] = [-W + (k / 14) * W * 2, -W + ((k + 1) / 14) * W * 2]
    ctx.fabric.poly([f.at(a, 0, -D), f.at(b, 0, -D), f.at(b, H, -D), f.at(a, H, -D)], back, k % 2 ? white : stripe)
  }
  const [x, , z] = f.at(0, 0, 0)
  ctx.metal.add(new THREE.SphereGeometry(0.07, 10, 8), at(x, P + 0.06, z), rgb('#c9922e'))
}

function cabinTop(ctx, f, W, D, accent) {
  const plank = rgb('#7a5434')
  const [H, P, O] = [2.35, 3.25, 0.32]
  ctx.wood.box(f, -W, W, 0, H, -D, -D + 0.06, plank, { back: true })
  for (const s of [-W, W - 0.06]) ctx.wood.box(f, s, s + 0.06, 0, H, -D, D - 0.3, plank, { back: true })
  for (const s of [-W + 0.05, W - 0.05]) post(ctx, f, s, D - 0.05, H, plank)
  for (const s of [-W, W]) {
    const n = [f.r[0] * Math.sign(s), 0, f.r[1] * Math.sign(s)]
    ctx.wood.poly([f.at(s, H, -D), f.at(s, H, D), f.at(s, P, 0)], n, plank)
  }
  for (const d of [-1, 1]) {
    const n = [f.n[0] * d * 0.6, 0.8, f.n[1] * d * 0.6]
    const [e, y] = [(D + O) * d, H - O * 0.72]
    const slab = (lift, builder, colour, grow) => builder.poly([f.at(-W - grow, y + lift, e), f.at(W + grow, y + lift, e), f.at(W + grow, P + 0.05 + lift, 0), f.at(-W - grow, P + 0.05 + lift, 0)], n, colour)
    slab(0, ctx.wood, rgb('#5d4028'), 0.25)
    slab(0.15, ctx.snow, SNOW, 0.22)
    // The visible front edge of the snow layer.
    ctx.snow.poly([f.at(-W - 0.22, y, e), f.at(W + 0.22, y, e), f.at(W + 0.22, y + 0.15, e), f.at(-W - 0.22, y + 0.15, e)], [f.n[0] * d, 0, f.n[1] * d], SNOW)
  }
  for (const s of [-W - 0.22, W + 0.22]) {
    for (const d of [-1, 1]) {
      ctx.snow.poly([f.at(s, H - O * 0.72, (D + O) * d), f.at(s, H - O * 0.72 + 0.15, (D + O) * d), f.at(s, P + 0.2, 0), f.at(s, P + 0.05, 0)], [f.r[0] * Math.sign(s), 0, f.r[1] * Math.sign(s)], SNOW)
    }
  }
  ctx.wood.box(f, -W, W, H - 0.24, H + 0.06, D - 0.04, D + 0.02, accent)
}

function goods(ctx, f, kind, W, D, random) {
  const put = (builder, geometry, s, y, d, colour) => builder.add(geometry, new THREE.Matrix4().makeRotationY(random() * 6).setPosition(...f.at(s, y, d)), colour)
  const mug = lathe([[0.045, 0], [0.05, 0.1], [0.042, 0.1], [0.038, 0.02]], 10)
  const jar = new THREE.CylinderGeometry(0.06, 0.06, 0.15, 10)
  const lid = new THREE.CylinderGeometry(0.062, 0.062, 0.03, 10)
  const heart = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 7)
  const doll = lathe([[0.07, 0], [0.09, 0.08], [0.05, 0.16], [0.065, 0.22], [0, 0.28]], 10)
  for (let s = -W + 0.25; s < W - 0.15; s += kind === 'bread' ? 0.24 : 0.19) {
    for (const [y, d] of [[1.01, D - 0.35], [1.01, D - 0.6], [1.39, -D + 0.27], [1.84, -D + 0.25]]) {
      if (random() < 0.14) continue
      const j = s + random.range(-0.04, 0.04)
      if (kind === 'mugs') put(ctx.paint, mug, j, y, d, rgb(random.pick(['#a3262a', '#e9e2d3', '#2f5a44', '#33507a'])))
      else if (kind === 'jars') {
        put(ctx.paint, jar, j, y + 0.075, d, rgb(random.pick(['#b8691b', '#7d1c22', '#c99a2b', '#5b2440'])))
        put(ctx.fabric, lid, j, y + 0.165, d, rgb(random.pick(['#e9e2d3', '#a3262a'])))
      } else if (kind === 'bread') put(ctx.fabric, heart, j, y + 0.02 + 0.03 * Math.floor(random() * 3), d, rgb(random.pick(['#7a4420', '#935628', '#6a3818'])))
      else put(ctx.paint, doll, j, y, d, rgb(random.pick(['#a3262a', '#c9922e', '#33507a', '#e9e2d3', '#2f5a44'])))
    }
  }
  if (kind === 'mugs') {
    // Copper pot for mulled wine.
    put(ctx.metal, lathe([[0.2, 0], [0.25, 0.1], [0.25, 0.32], [0.27, 0.34], [0, 0.34]], 20), W - 0.42, 1.01, D - 0.48, rgb('#c06a35'))
    ctx.steam.push(f.at(W - 0.42, 1.4, D - 0.48))
  }
}

function garland(ctx, f, W, D, top) {
  const random = rng(9)
  const swag = []
  for (let k = 0; k <= 24; k++) {
    const t = k / 24
    swag.push(f.at(-W - 0.1 + t * (2 * W + 0.2), top - 0.14 * Math.abs(Math.sin(t * Math.PI * 3)), D + 0.36))
  }
  ctx.bulbs.line(swag.map(([x, y, z]) => [x + f.n[0] * 0.07, y, z + f.n[1] * 0.07]), 0.13, WARM, 0.024, 0.2)
  // Spruce garland: short sprigs that point in all directions.
  const sprig = new THREE.ConeGeometry(0.016, 0.15, 3).translate(0, 0.06, 0)
  const m = new THREE.Matrix4()
  for (let k = 0; k < 330; k++) {
    const s = random() * (swag.length - 1.001)
    const [a, b] = [swag[Math.floor(s)], swag[Math.floor(s) + 1]]
    const p = a.map((v, i) => v + (b[i] - v) * (s % 1) + random.range(-0.025, 0.025))
    m.makeRotationFromEuler(new THREE.Euler(random() * 6.3, random() * 6.3, random() * 6.3)).setPosition(p[0], p[1] + 0.02, p[2])
    ctx.fabric.add(sprig, m, rgb(random() < 0.5 ? '#1f4a2d' : '#2c5a37'))
  }
}

/** Light strings between the roofs. `anchors` gives the two facade points for each u. */
export function addLightStrings(ctx, scene, anchors) {
  const random = rng(77)
  const wires = []
  anchors.forEach(([a, b], i) => {
    const sag = 1.9 + random() * 0.5
    const span = Math.hypot(b[0] - a[0], b[2] - a[2])
    const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
    const points = Array.from({ length: 33 }, (_, k) => p(k / 32))
    for (let k = 1; k < points.length; k++) wires.push(...points[k - 1], ...points[k])
    const icicles = i % 2 === 0
    ctx.bulbs.line(points, icicles ? 0.3 : 0.42, icicles ? ICE : WHITE, icicles ? 0.028 : 0.045, 0.06)
    if (icicles) {
      for (let s = 0.6; s < span - 0.6; s += 0.34) {
        const [x, y, z] = p(s / span)
        const drops = 1 + Math.floor(random() * 4)
        for (let d = 1; d <= drops; d++) ctx.bulbs.add(x, y - d * 0.2, z, ICE.map((c) => c * 0.85), 0.024, 0.35)
      }
      snowflake(ctx, ...p(0.5))
    }
    for (const t of [0.2, 0.5, 0.8]) {
      const [x, y, z] = p(t)
      ctx.field.add(x, y - 0.5, z, icicles ? '#a9c4ff' : '#ffe0b4', 5, 14)
    }
  })
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3))
  scene.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#0b0d12' })))
}

function snowflake(ctx, x, y, z) {
  const c = [2.3, 2.7, 3.4]
  const facing = heading(1, 0)
  const [rx, rz] = [Math.cos(facing), -Math.sin(facing)]
  const dot = (s, h) => ctx.bulbs.add(x + rx * s, y - 0.95 + h, z + rz * s, c, 0.034, 0.15)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    for (let r = 0.1; r <= 0.75; r += 0.09) dot(Math.sin(a) * r, Math.cos(a) * r)
    for (const [r, side] of [[0.4, 1], [0.4, -1], [0.58, 1], [0.58, -1]]) {
      for (const e of [0.1, 0.19]) dot(Math.sin(a) * r + Math.sin(a + side * 0.9) * e, Math.cos(a) * r + Math.cos(a + side * 0.9) * e)
    }
  }
}

export function addBenches(ctx) {
  for (const [u, v, dv] of [[6, -10.5, 1], [14, -10.6, 1], [33, -10.4, 1], [6, 11.6, -1], [33, 10.6, -1], [96, -9.6, 1], [96, 6.6, -1]]) {
    const f = propFrame(u, v, 0, dv)
    for (const s of [-0.75, 0.75]) ctx.metal.box(f, s - 0.04, s + 0.04, 0, 0.44, -0.22, 0.22, IRON, { back: true })
    for (const d of [-0.17, 0, 0.17]) ctx.wood.box(f, -0.95, 0.95, 0.44, 0.48, d - 0.07, d + 0.07, rgb('#7c5a3a'), { back: true })
    for (const y of [0.66, 0.84]) ctx.wood.box(f, -0.95, 0.95, y, y + 0.12, -0.27, -0.23, rgb('#7c5a3a'), { back: true })
    ctx.snow.box(f, -0.93, 0.93, 0.48, 0.55, -0.22, 0.22, SNOW, { back: true })
    const [x, , z] = f.at(0, 0, 0)
    ctx.colliders.push({ x, z, r: 0.75 })
  }
}
