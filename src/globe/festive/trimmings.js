import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { beam, rod } from '../../square/propFrame.js'

const [RED, DEEP, GOLD, STRAW, BROWN, TWINE] = ['#c4202e', '#8e1420', '#dca03c', '#e6bf74', '#7a5136', '#d8c49a'].map(rgb)
const [LEAF, OLIVE, PEARL] = ['#8fab4e', '#73883f', '#f8f6ea'].map(rgb)
const vec = (p) => new THREE.Vector3(...p)
const ball = new THREE.SphereGeometry(1, 10, 8)
const berry = new THREE.SphereGeometry(1, 7, 5)
const sized = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)

/** A frame at a point: `n` looks away from what the thing hangs on, and `up` is up. */
export function hook(at, n, up = [0, 1, 0]) {
  const z = vec(n).normalize()
  const x = vec(up).cross(z).normalize()
  const y = z.clone().cross(x)
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at)
}

/** A cone with open scales that hangs from `at`. */
const CONE = (() => {
  const [rows, sides] = [11, 14]
  const points = Array.from({ length: rows * 2 + 1 }, (_, i) => { const t = i / (rows * 2); return new THREE.Vector2(0.012 + 0.42 * Math.sin(Math.PI * (0.1 + 0.86 * t)) ** 0.8 * (i % 2 ? 1.12 : 0.66), 1 - t * 1.6 - (i % 2 ? 0.05 : 0)) })
  const g = new THREE.LatheGeometry(points, sides)
  const { position } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const [ring, side] = [i % points.length, Math.floor(i / points.length)]
    const k = (side + (ring >> 1)) % 2 ? 0.76 : 1.1
    position.setXYZ(i, position.getX(i) * k, position.getY(i), position.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g
})()
export function cone(ctx, at, size, tilt = 0, turn = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).scale(vec([size, size, size])).setPosition(...at)
  ctx.wood.add(CONE, m, BROWN)
  ctx.laid.add(ball, m.clone().multiply(sized([0, 0.86, 0], 0.34, 0.16)), [0.8, 0.82, 0.92])
}

/** A star of straw as in Estonian homes: stalks that cross in the middle, bound with red thread. */
export function strawStar(ctx, at, n, r) {
  const m = hook(at, n)
  const p = (a, d, z = 0) => vec([Math.sin(a) * d, Math.cos(a) * d, z]).applyMatrix4(m).toArray()
  const arms = 8
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * Math.PI
    for (const side of [-1, 1]) beam(ctx.paint, p(a + side * 0.035, r), p(a + Math.PI + side * 0.035, r), r * 0.026, STRAW)
  }
  // Each two stalks are tied together, which makes the small points between the long ones.
  for (let k = 0; k < arms * 2; k++) {
    const [a, b] = [k, k + 0.5].map((i) => (i / arms) * Math.PI)
    beam(ctx.paint, p(a, r * 0.56, 0.01), p(b, r * 0.8, 0.01), r * 0.02, STRAW)
    beam(ctx.paint, p(b, r * 0.8, 0.01), p(a + Math.PI / arms, r * 0.56, 0.01), r * 0.02, STRAW)
  }
  ctx.fabric.add(new THREE.TorusGeometry(r * 0.13, r * 0.035, 5, 14), m, RED)
  ctx.fabric.add(new THREE.TorusGeometry(r * 0.56, r * 0.014, 4, 24), m, RED)
}

/** A band of cloth through points, visible from both sides. `across` is its width as a vector. */
export function band(ctx, points, across, colour) {
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]]
    const side = (point, k) => point.map((c, j) => c + (across[j] * k) / 2)
    const n = vec(q).sub(vec(p)).cross(vec(across)).normalize()
    const shape = [side(p, -1), side(q, -1), side(q, 1), side(p, 1)]
    const shade = 0.8 + 0.35 * Math.abs(n.y)
    for (const s of [1, -1]) ctx.fabric.poly(shape.map((c) => c.map((v, j) => v + n.getComponent(j) * 0.003 * s)), n.toArray().map((v) => v * s), colour.map((c) => c * shade))
  }
}

/** A large bow: two loops of a wide band, a knot and two ends that hang down. */
export function ribbonBow(ctx, at, n, size, { colour = RED, ends = 1.5 } = {}) {
  const m = hook(at, n)
  const p = (x, y, z) => vec([x * size, y * size, z * size]).applyMatrix4(m).toArray()
  const wide = vec([0, 0, 0.42 * size]).transformDirection(m).multiplyScalar(0.42 * size)
  for (const k of [-1, 1]) {
    const loop = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI * 2; const r = Math.sin(a / 2); return p(k * r * (0.98 + 0.12 * Math.cos(a)), 0.3 * Math.sin(a) * r + 0.2 * r, 0.1) })
    band(ctx, loop, wide.toArray(), colour)
    const tail = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return p(k * (0.1 + 0.5 * t + 0.07 * Math.sin(t * 7)), -ends * t, 0.12 + 0.09 * Math.sin(t * 6 + k)) })
    band(ctx, tail, vec([0.36, 0.1 * k, 0.12]).transformDirection(m).multiplyScalar(0.36 * size).toArray(), DEEP.map((c, i) => (c + colour[i]) / 2))
  }
  ctx.fabric.add(ball, m.clone().multiply(sized([0, 0.02, 0.14 * size], size * 0.17, size * 0.2, size * 0.17)), colour.map((c) => c * 1.15))
}

export function bauble(ctx, at, r, colour) {
  ctx.metal.add(ball, sized(at, r), colour)
  ctx.metal.add(new THREE.CylinderGeometry(r * 0.24, r * 0.28, r * 0.24, 7), sized([at[0], at[1] + r * 1.05, at[2]], 1), GOLD)
}

/** Three red berries, as on a holly twig. */
export function berries(ctx, at, r, random) {
  for (let k = 0; k < 3; k++) ctx.paint.add(berry, sized(at.map((c) => c + random.range(-1.2, 1.2) * r), r), RED)
}

/** A leaf of mistletoe: long, thick and round at its end, folded along the middle. */
const LEAF_LINE = [[0, 0], [0.16, 0.3], [0.2, 0.62], [0.13, 0.9], [0, 1]]
function leaf(ctx, m, colour) {
  for (const k of [-1, 1]) for (const face of [1, -1]) {
    const at = ([x, y]) => vec([x * k, y, Math.abs(x) * 0.35 - 0.12 * y * y + 0.004 * face]).applyMatrix4(m).toArray()
    const n = vec([-k * 0.33 * face, 0.1 * face, face]).transformDirection(m).toArray()
    ctx.paint.poly(LEAF_LINE.map(at), n, colour)
  }
}

/** A round bunch of mistletoe with white berries that hangs from `at` on a red ribbon. `r` is its size in metres. */
export function mistletoe(ctx, at, r, random) {
  const middle = [at[0], at[1] - r * 1.5, at[2]]
  const spin = new THREE.Quaternion()
  const grow = (from, way, long, level) => {
    const to = from.clone().addScaledVector(way, long)
    rod(ctx.paint, from.toArray(), to.toArray(), 0.007 + 0.004 * (3 - level) * r, OLIVE)
    // Every stem of a mistletoe ends in a fork. Two leaves and some berries are in the fork.
    const side = vec([random.range(-1, 1), random.range(-1, 1), random.range(-1, 1)]).cross(way).normalize()
    if (level === 3 || random() < 0.4) {
      for (const k of [-1, 1]) {
        const out = way.clone().multiplyScalar(0.75).addScaledVector(side, k * 0.8).normalize()
        const size = r * random.range(0.34, 0.5)
        const m = new THREE.Matrix4().makeRotationFromQuaternion(spin.setFromUnitVectors(vec([0, 1, 0]), out)).multiply(new THREE.Matrix4().makeRotationY(random() * 3)).scale(vec([size, size, size])).setPosition(to)
        leaf(ctx, m, (random() < 0.7 ? LEAF : OLIVE).map((c) => c * random.range(0.85, 1.35)))
      }
      if (random() < 0.7) for (let k = 0; k < 2; k++) ctx.paint.add(berry, sized(to.clone().addScaledVector(side, (k - 0.5) * r * 0.09).toArray(), r * random.range(0.05, 0.068)), PEARL)
    }
    if (level === 3) return
    for (const k of [-1, 1]) grow(to, way.clone().addScaledVector(side, k * random.range(0.45, 0.75)).normalize(), long * random.range(0.68, 0.9), level + 1)
  }
  for (let k = 0; k < 13; k++) {
    // Evenly in all directions, like the points on a ball.
    const y = 1 - (2 * (k + 0.5)) / 13
    const a = k * 2.4
    grow(vec(middle), vec([Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)]), r * 0.36, 1)
  }
  band(ctx, [at, [at[0], middle[1] + r * 0.6, at[2]]], [0, 0, 0.05], RED)
}

/** Boards with gaps around a filled box: the foot of what stands on the snow for some weeks. `f` is its frame, see square/propFrame.js. */
export function crate(ctx, f, [s0, s1], [d0, d1], high, random, colour) {
  const rows = 3
  for (let k = 0; k < rows; k++) {
    const [a, b] = [(high * k) / rows + 0.015, (high * (k + 1)) / rows - 0.015]
    const own = colour.map((c) => c * random.range(0.8, 1.15))
    ctx.wood.box(f, s0, s1, a, b, d1 - 0.03, d1, own, { back: true })
    ctx.wood.box(f, s0, s1, a, b, d0, d0 + 0.03, own, { back: true })
    ctx.wood.box(f, s0, s0 + 0.03, a, b, d0, d1, own, { back: true })
    ctx.wood.box(f, s1 - 0.03, s1, a, b, d0, d1, own, { back: true })
  }
  for (const s of [s0, s1 - 0.07]) for (const d of [d0 - 0.02, d1 - 0.05]) ctx.wood.box(f, s, s + 0.07, 0, high + 0.03, d, d + 0.07, colour, { back: true })
  const middle = f.at((s0 + s1) / 2, high - 0.12, (d0 + d1) / 2)
  ctx.laid.add(ball, hook(middle, [f.n[0], 0, f.n[1]]).scale(vec([(s1 - s0) * 0.47, 0.2, (d1 - d0) * 0.47])), [0.8, 0.82, 0.92])
}

/** A rope with a peg in the snow, so that the wind does not move a tall thing. */
export function guyRope(ctx, from, to) {
  rod(ctx.fabric, from, to, 0.012, TWINE)
  beam(ctx.wood, [to[0], to[1] - 0.2, to[2]], [to[0], to[1] + 0.22, to[2]], 0.025, BROWN)
}
export const COLOURS = { RED, DEEP, GOLD }

/** One side of a star of lamp glass with five points. */
export function goldStar(ctx, at, n, r) {
  const m = hook(at, n)
  const p = (x, y, z) => vec([x, y, z]).applyMatrix4(m).toArray()
  const tips = Array.from({ length: 10 }, (_, i) => { const k = i % 2 ? r * 0.44 : r; return [Math.sin((i * Math.PI) / 5) * k, Math.cos((i * Math.PI) / 5) * k] })
  tips.forEach((q, i) => ctx.glow.poly([p(0, 0, r * 0.25), p(...q, 0), p(...tips[(i + 1) % 10], 0)], n, i % 2 ? [3.4, 1.9, 0.6] : [2.6, 1.3, 0.4]))
}
