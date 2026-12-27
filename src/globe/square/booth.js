import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { FOOT, beam, floorUnder, outline, propFrame } from '../../square/propFrame.js'
import { lifted } from '../../tiles/lifted.js'
import { faceNormal } from '../../city/building.js'

const [LIGHT_WOOD, DARK_WOOD] = [rgb('#c89058'), rgb('#7a4a34')]
const PALE = rgb('#f0e2d0')
const sphere = new THREE.SphereGeometry(1, 9, 7)
const jar = new THREE.CylinderGeometry(1, 0.85, 2, 9)
const scaled = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)

/** What lies on a counter. Each function puts piece `k` at a place. */
const GOODS = {
  gingerbread(ctx, at, k) {
    ctx.fabric.add(jar, scaled(at(0, 0.03), 0.13, 0.03), rgb(['#a5622f', '#8f4f26', '#b87236'][k % 3]))
    ctx.fabric.add(sphere, scaled(at(0, 0.075), 0.06, 0.02), PALE)
  },
  mugs(ctx, at, k) {
    ctx.fabric.add(jar, scaled(at(0, 0.1), 0.075, 0.1), rgb(['#c8333c', '#e8b04a', '#3f7a9a', '#e9e2d6'][k % 4]))
  },
  mittens(ctx, at, k) {
    ctx.fabric.add(sphere, scaled(at(0, 0.12), 0.1, 0.14, 0.05), rgb(['#c8333c', '#2f7f86', '#e8b04a', '#8a4a90'][k % 4]))
  },
  baubles(ctx, at, k) {
    ctx.metal.add(sphere, scaled(at(0, 0.11), 0.1), rgb(['#c0283c', '#d99a2c', '#3f62c0', '#8a3aa0', '#2f8f70'][k % 5]))
  },
}

/** A wooden booth with a deep, sagging roof. Its walls lean a little. */
export function addBooth(ctx, { u, v, front, colour, cloth, goods, seed, length, width }, ground) {
  const straight = propFrame(u, v, ...front)
  const random = rng(seed * 31)
  const [L, W] = [length / 2, width / 2]
  const lean = random.range(-0.07, 0.07)
  const f = { ...straight, at: (s, y, d) => straight.at(s + Math.max(0, y) * lean, y + 0.03 * Math.sin(s * 2 + seed), d) }
  const floor = floorUnder(straight, L, W, ground)
  const paint = rgb(colour)
  lifted(ctx, floor, () => {
    const plank = (frame, s0, s1, y0, y1, d0, d1) => ctx.wood.box(frame, s0, s1, y0, y1, d0, d1, paint.map((c) => c * random.range(0.95, 1.7)), { back: true })
    // The walls of upright planks: the front up to the counter, the others up to the roof.
    for (let s = -L; s < L - 0.05; s += 0.22) {
      plank(f, s + 0.008, Math.min(L, s + 0.212), FOOT, 0.98, W - 0.05, W + random.range(0, 0.02))
      plank(f, s + 0.008, Math.min(L, s + 0.212), FOOT, 2.3, -W, -W + 0.05)
    }
    for (const k of [-1, 1]) {
      const [n, r] = [straight.r.map((c) => c * k), straight.n]
      const wall = { r, n, at: (a, y, d) => f.at(k * (L + d), y, a) }
      for (let a = -W; a < W - 0.05; a += 0.23) plank(wall, a + 0.008, Math.min(W, a + 0.222), FOOT, a < 0 ? 2.3 : 1.1, -0.05, random.range(0, 0.02))
      for (const d of [-W, W]) beam(ctx.wood, f.at(k * L, FOOT, d), f.at(k * L, 2.4, d), 0.07, DARK_WOOD)
      beam(ctx.wood, f.at(k * L, 1.75, W), f.at(k * (L - 0.5), 2.3, W), 0.045, DARK_WOOD)
      beam(ctx.wood, f.at(k * L, 2.35, -W - 0.3), f.at(k * L, 2.35, W + 0.55), 0.07, DARK_WOOD)
      // The gable.
      for (let i = 0; i < 8; i++) {
        const [a, b] = [i, i + 1].map((j) => -W + (2 * W * j) / 8)
        const top = (d) => 2.35 + (1 - Math.abs(d) / W) * 1.15
        ctx.wood.poly([f.at(k * L, 2.35, a), f.at(k * L, 2.35, b), f.at(k * L, top(b), b), f.at(k * L, top(a), a)], [n[0], 0, n[1]], paint.map((c) => c * random.range(0.95, 1.7)))
      }
    }
    ctx.wood.box(f, -L - 0.12, L + 0.12, 0.98, 1.05, W - 0.45, W + 0.22, LIGHT_WOOD, { back: true })
    ctx.wood.box(f, -L + 0.1, L - 0.1, 1.55, 1.59, -W + 0.05, -W + 0.32, LIGHT_WOOD, { back: true })
    ctx.wood.box(f, -L, L, 2.26, 2.4, W - 0.06, W + 0.08, DARK_WOOD, { back: true })

    // The roof has steps along the ridge, so that it can sag in the middle.
    const [parts, over] = [7, 0.5]
    const ridge = (t) => 3.62 - 0.3 * Math.sin(t * Math.PI) + 0.1 * random() * (t > 0 && t < 1)
    const ridges = Array.from({ length: parts + 1 }, (_, i) => ridge(i / parts))
    const eaves = [-1, 1].map(() => Array.from({ length: parts + 1 }, () => 2.2 + random.range(-0.05, 0.05)))
    for (const [k, side] of [-1, 1].entries()) for (let i = 0; i < parts; i++) {
      const s = (j) => -L - 0.35 + ((2 * L + 0.7) * j) / parts
      const points = [f.at(s(i), eaves[k][i], side * (W + over)), f.at(s(i + 1), eaves[k][i + 1], side * (W + over)), f.at(s(i + 1), ridges[i + 1], 0), f.at(s(i), ridges[i], 0)]
      ctx.roof.poly(points, faceNormal(points), rgb('#7a3f38'))
      ctx.wood.poly(points.map(([x, y, z]) => [x, y - 0.06, z]), faceNormal(points).map((c) => -c), DARK_WOOD)
    }
    for (const side of [-1, 1]) beam(ctx.wood, f.at(side * (L + 0.35), 2.16, W + over), f.at(side * (L + 0.35), 3.55, 0), 0.06, LIGHT_WOOD)

    // A striped cloth above the counter, with a wavy edge.
    const stripes = 12
    for (let i = 0; i < stripes; i++) {
      const s = (j) => -L + (2 * L * j) / stripes
      const tint = i % 2 ? PALE : rgb(cloth)
      const [a, b, c, d] = [f.at(s(i), 2.18, W + 0.1), f.at(s(i + 1), 2.18, W + 0.1), f.at(s(i + 1), 1.92, W + 0.75), f.at(s(i), 1.92, W + 0.75)]
      ctx.fabric.poly([a, b, c, d], [straight.n[0] * 0.4, 0.9, straight.n[1] * 0.4], tint)
      const low = f.at((s(i) + s(i + 1)) / 2, 1.68, W + 0.77)
      ctx.fabric.poly([d, c, f.at(s(i + 1), 1.78, W + 0.77), low, f.at(s(i), 1.78, W + 0.77)], [straight.n[0], 0, straight.n[1]], tint)
    }

    const piece = GOODS[goods]
    for (let k = 0, s = -L + 0.2; s < L - 0.1; k++, s += 0.23) {
      if (k % 5 !== 4) piece(ctx, (ds, y) => f.at(s + ds, 1.05 + y, W - 0.28 + random() * 0.06), k)
      if (k % 4 !== 1) piece(ctx, (ds, y) => f.at(s + ds, 1.05 + y, W - 0.02), k + 2)
      piece(ctx, (ds, y) => f.at(s + ds, 1.59 + y, -W + 0.18), k + 1)
    }
    // Round lamps below the eaves, and a warm room.
    for (let i = 0; i <= 8; i++) {
      const [x, y, z] = f.at(-L - 0.1 + ((2 * L + 0.2) * i) / 8, 2.08 - 0.07 * Math.sin((i / 8) * Math.PI), W + over + 0.02)
      ctx.glow.add(sphere, scaled([x, y, z], 0.075), i % 3 === 1 ? [6, 2.2, 1.6] : [6.5, 3.6, 1.3])
    }
    for (const s of [-0.8, 0.8]) {
      const [x, y, z] = f.at(s, 2, 0)
      ctx.glow.add(sphere, scaled([x, y, z], 0.09), [8, 5, 2.2])
      ctx.field.add(...f.at(s, 1.75, 0.2), '#ffa650', 9, 5)
    }
    ctx.field.add(...f.at(0, 1.7, W + 1), '#ff9a48', 17, 8)
  })
  ctx.colliders.push(outline(straight, L + 0.1, W + 0.2))
}
