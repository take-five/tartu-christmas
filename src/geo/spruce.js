import * as THREE from 'three'
import { rgb } from './MeshBuilder.js'

const GREENS = ['#1f4a2d', '#2c5a37', '#23502f'].map(rgb)
/** Lighter than a tree, because a garland is seen from close by. */
const FRESH = ['#3d7a4c', '#4f8a57', '#356b45'].map(rgb)
const turned = new THREE.Matrix4()

/** A twig of 1 m along y, with thin needles that point out and forward. */
function twig(needles) {
  const [position, normal] = [[], []]
  for (let i = 0; i < needles; i++) {
    const [a, y] = [i * 2.4, (i / needles) * 0.85]
    const [c, s] = [Math.cos(a), Math.sin(a)]
    // The last needle is the tip of the twig.
    const [out, up] = i === needles - 1 ? [0, 0.15] : [0.19, 0.17]
    const wide = 0.032
    position.push(-s * wide, y - 0.02, c * wide, s * wide, y - 0.02, -c * wide, c * out, y + up, s * out)
    for (let k = 0; k < 3; k++) normal.push(c * 0.8, 0.6, s * 0.8)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  return geometry
}

const core = (length) => new THREE.CylinderGeometry(0.014, 0.014, length, 5, 1, true).translate(0, length / 2, 0)

/** Short twigs in all directions around a line of points. `step` is the distance between them. */
export function spruceRope(ctx, points, random, { r = 0.07, step = 0.008, size = 0.17, needles = 12 } = {}) {
  const sprig = twig(ctx.plain ? 6 : needles).scale(size, size, size)
  const gap = ctx.plain ? step * 3 : step
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    // The twigs are bound to a rope.
    ctx.fabric.add(core(length), turned.compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize()), new THREE.Vector3(1, 1, 1)), FRESH[2])
    for (let s = random() * gap; s < length; s += gap) {
      const p = a.map((v, k) => v + ((b[k] - v) * s) / length + random.range(-r, r) * 0.45)
      turned.makeRotationFromEuler(new THREE.Euler(random() * 6.3, random() * 6.3, random() * 6.3)).setPosition(...p)
      ctx.fabric.add(sprig, turned, random.pick(FRESH))
    }
  }
}

/** A small spruce with a dark core and boughs that point down and out. */
export function smallSpruce(ctx, x, y, z, height, random) {
  const radius = height * 0.33
  const at = new THREE.Matrix4().makeTranslation(x, y, z)
  ctx.fabric.add(new THREE.ConeGeometry(radius * 0.55, height * 0.9, 7, 1, true).translate(0, height * 0.5, 0), at, rgb('#12281a'))
  const count = Math.round((ctx.plain ? 60 : 200) * height)
  const bough = new THREE.ConeGeometry(0.045, 1, 3, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5)
  for (let k = 0; k < count; k++) {
    const t = 1 - Math.sqrt(1 - (k + random()) / (count * 1.02))
    const length = radius * (1 - t) * random.range(0.8, 1.15) + 0.06
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.35 - t * 0.9 + random.range(-0.15, 0.15), k * 2.4, 0, 'YXZ'))
    m.scale(new THREE.Vector3(1 + height * 0.5, 1, length)).setPosition(x, y + height * (0.08 + 0.9 * t), z)
    ctx.fabric.add(bough, m, random.pick(GREENS))
  }
}

export function pottedSpruce(ctx, x, y, z, height, random) {
  ctx.metal.add(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 12), new THREE.Matrix4().makeTranslation(x, y + 0.19, z), rgb('#17191a'))
  smallSpruce(ctx, x, y + 0.3, z, height, random)
}
