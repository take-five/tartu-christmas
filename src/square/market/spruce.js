import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'

const GREENS = ['#1f4a2d', '#2c5a37', '#23502f'].map(rgb)
const turned = new THREE.Matrix4()

/** Short sprigs in all directions around a line of points. `step` is the distance between them. */
export function spruceRope(ctx, points, random, { r = 0.07, step = 0.022, size = 0.2 } = {}) {
  const sprig = new THREE.ConeGeometry(size * 0.16, size, 3, 1, true).translate(0, size * 0.3, 0)
  const gap = ctx.plain ? step * 3 : step
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    for (let s = random() * gap; s < length; s += gap) {
      const p = a.map((v, k) => v + ((b[k] - v) * s) / length + random.range(-r, r) * 0.6)
      turned.makeRotationFromEuler(new THREE.Euler(random() * 6.3, random() * 6.3, random() * 6.3)).setPosition(...p)
      ctx.fabric.add(sprig, turned, random.pick(GREENS))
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
