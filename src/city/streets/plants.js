import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'

// Plants and stones of gardens. A tree with a trunk belongs to `trees` of a street, because the page has a mesh for it.
const SNOW = rgb('#c9d2e0')
const TWIG = rgb('#5b4a3c')
const BARK = rgb('#4a4037')
const STRAND = rgb('#6a5a34')
const THUJA = rgb('#1f2f22')
const STONE = rgb('#8f8b86')

/** Three uneven stones. Points at the same place must move together, or the stone would have gaps. */
const ROCKS = [1, 2, 3].map((seed) => {
  const rock = new THREE.IcosahedronGeometry(0.5, 1)
  const p = rock.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e3) / 1e3)
    const k = 1 + 0.17 * Math.sin(x * 11 + seed * 2.1) + 0.14 * Math.sin(y * 13 + z * 9 + seed)
    p.setXYZ(i, x * k, y * k, z * k)
  }
  rock.computeVertexNormals()
  return rock
})
/** The faces of a stone with their middle above a height. Snow lies on the top ones, and the lowest are in the ground. */
function facesAbove(rock, least) {
  const p = rock.attributes.position
  const kept = Array.from({ length: p.count / 3 }, (_, f) => f).filter((f) => p.getY(f * 3) + p.getY(f * 3 + 1) + p.getY(f * 3 + 2) > least * 3).flatMap((f) => [f * 3, f * 3 + 1, f * 3 + 2])
  const part = rock.clone()
  part.setIndex(kept)
  return part
}
const SHAPES = ROCKS.map((rock) => ({ stone: facesAbove(rock, -0.36), snow: facesAbove(rock, 0.2) }))
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const seedOf = ({ at: [x, z] }) => rng(Math.round(x * 37 + z * 101) >>> 0)

/** Flat strip between two places that people see from both sides. `a` and `b` are its widths. */
function blade(builder, p, q, a, b, colour) {
  const [dx, dz] = [q[0] - p[0], q[2] - p[2]]
  const l = Math.hypot(dx, dz) || 1
  const across = [-dz / l, dx / l]
  const points = [[p, -a], [p, a], [q, b], [q, -b]].map(([[x, y, z], w]) => [x + across[0] * w, y, z + across[1] * w])
  for (const k of [1, -1]) builder.poly(points, [across[1] * 0.3 * k, k, -across[0] * 0.3 * k], colour)
}

/** Upright strip: its width is across the view from the middle of the plant. */
function stem(builder, p, q, a, b, colour, angle) {
  const across = [Math.cos(angle), Math.sin(angle)]
  // A tip without width needs one triangle instead of two.
  const points = [[p, -a], [p, a], [q, b], ...(b ? [[q, -b]] : [])].map(([[x, y, z], w]) => [x + across[0] * w, y, z + across[1] * w])
  for (const k of [1, -1]) builder.poly(points, [-across[1] * k, 0, across[0] * k], colour)
}

const size = (standard) => (thing) => (thing.size ?? standard)

export const PLANTS = {
  /** Bare twigs from one root, with some snow on them. */
  bush: { r: (t) => size(1.4)(t) * 0.32, build: (ctx, { x, y, z, near }, thing) => {
    if (!near) return
    const random = seedOf(thing)
    const high = size(1.4)(thing)
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + random() * 0.4
      const [lean, h] = [random.range(0.15, 0.6) * high, random.range(0.65, 1) * high]
      const knee = [x + Math.cos(a) * lean * 0.45, y + h * 0.55, z + Math.sin(a) * lean * 0.45]
      stem(ctx.fabric, [x + Math.cos(a) * 0.08, y - 0.05, z + Math.sin(a) * 0.08], knee, 0.011, 0.008, TWIG, a + Math.PI / 2)
      for (const turn of [-0.45, 0.35]) stem(ctx.fabric, knee, [x + Math.cos(a + turn) * lean, y + h * (turn < 0 ? 1 : 0.88), z + Math.sin(a + turn) * lean], 0.01, 0, TWIG, a + turn + Math.PI / 2)
      if (i % 3 === 0) blade(ctx.snow, knee, [x + Math.cos(a) * lean * 0.8, y + h * 0.86, z + Math.sin(a) * lean * 0.8], 0.018, 0.006, SNOW)
    }
  } },
  /** Narrow dark evergreen that stays green in winter. */
  thuja: { r: 0.5, build: (ctx, { x, y, z, near }, thing) => {
    const high = size(4)(thing)
    const random = seedOf(thing)
    const wide = Math.min(0.72, high * 0.16) * random.range(0.9, 1.1)
    const shape = (points, sides) => new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r * wide, h * high)), sides)
    const turn = new THREE.Matrix4().makeRotationY(random() * 6)
    ctx.fabric.add(shape(near ? [[0.75, 0], [1, 0.14], [0.94, 0.45], [0.7, 0.72], [0.36, 0.91], [0, 1]] : [[0.9, 0], [0.95, 0.4], [0, 1]], near ? 8 : 4), at(x, y - 0.05, z).multiply(turn), THUJA)
    if (!near) return
    // Snow lies in small patches on the twigs.
    for (let i = 0; i < 14; i++) {
      const [a, t] = [i * 2.4 + random(), 0.18 + (0.8 * i) / 14]
      const r = wide * (t < 0.45 ? 0.98 : t < 0.72 ? 0.98 - (t - 0.45) * 0.95 : 0.74 - (t - 0.72) * 2.05) + 0.02
      const [w, h] = [random.range(0.04, 0.1) * (1.2 - t * 0.7), random.range(0.02, 0.05)]
      const p = (side, up, out) => [x + Math.cos(a) * (r + out) - Math.sin(a) * side, y + t * high + up, z + Math.sin(a) * (r + out) + Math.cos(a) * side]
      ctx.snow.poly([p(-w, 0, 0.03), p(w * 0.7, -h * 0.4, 0.04), p(w, h * 0.5, 0), p(0, h, -0.06)], [Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6], SNOW)
    }
  } },
  /** Weeping tree: a leaning trunk, and thin strands that hang down to the ground. */
  willow: { r: 0.45, build: (ctx, { x, y, z, frame, near }, thing) => {
    const random = seedOf(thing)
    const high = size(7)(thing)
    const top = frame.at(0, high * 0.62, high * 0.12)
    const trunk = new THREE.CylinderGeometry(high * 0.018, high * 0.032, 1, near ? 7 : 4, 1, true)
    const way = new THREE.Vector3(top[0] - x, top[1] - y + 0.2, top[2] - z)
    const m = new THREE.Matrix4().compose(new THREE.Vector3((x + top[0]) / 2, (y - 0.2 + top[1]) / 2, (z + top[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()), new THREE.Vector3(1, way.length(), 1))
    ctx.fabric.add(trunk, m, BARK)
    const limbs = near ? 13 : 7
    for (let i = 0; i < limbs; i++) {
      const a = (i / limbs) * Math.PI * 2 + random() * 0.3
      const reach = high * random.range(0.26, 0.44)
      const rise = high * random.range(0.14, 0.32)
      // A limb goes up and then bends down, and each strand hangs from it.
      const point = (t) => [top[0] + Math.cos(a) * reach * t, top[1] + rise * (1 - (1.35 * t - 0.95) ** 2) + rise * -0.0975, top[2] + Math.sin(a) * reach * t]
      const joints = near ? [0, 0.33, 0.66, 1] : [0, 0.6, 1]
      for (let k = 1; k < joints.length; k++) stem(ctx.fabric, point(joints[k - 1]), point(joints[k]), high * 0.01 * (1.1 - joints[k - 1]), high * 0.01 * (1.1 - joints[k]), BARK, a + Math.PI / 2)
      const strands = near ? 12 : 4
      for (let k = 0; k < strands; k++) {
        const from = point(0.3 + (0.7 * (k + random())) / strands)
        const swing = random.range(-0.3, 0.3)
        const low = y + random.range(0.1, 0.4) * high
        stem(ctx.fabric, from, [from[0] + Math.cos(a) * 0.2 - Math.sin(a) * swing, Math.min(low, from[1] - 0.5), from[2] + Math.sin(a) * 0.2 + Math.cos(a) * swing], near ? 0.01 : 0.022, 0, STRAND, a + random() * 3)
      }
    }
  } },
  boulder: { r: (t) => size(0.6)(t) * 0.6, build: (ctx, { x, y, z, near }, thing) => {
    if (!near) return
    const random = seedOf(thing)
    const s = size(0.6)(thing)
    const { stone, snow } = SHAPES[Math.floor(random() * 3)]
    const m = at(x, y + s * 0.2, z).multiply(new THREE.Matrix4().makeRotationY(random() * 6)).multiply(new THREE.Matrix4().makeScale(s * random.range(1.3, 1.9), s * 1.35, s * random.range(1, 1.3)))
    ctx.plaster.add(stone, m, STONE.map((v) => v * random.range(0.75, 1.15)))
    ctx.snow.add(snow, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0)), SNOW)
  } },
}
