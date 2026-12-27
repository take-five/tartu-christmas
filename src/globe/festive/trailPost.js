import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { beam } from '../../square/propFrame.js'
import { cone, ribbonBow } from './trimmings.js'

const [PINE, RED, IRON, FIR] = ['#c99a62', '#c4202e', '#2a2630', '#23543a'].map(rgb)
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 8, 6)
const at = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)

/** The middle of the lamp of a small lantern above its foot, in metres, and how far it hangs from the post. */
const [LAMP_HIGH, LAMP_OUT] = [1.62, 0.34]
/** The direction [x, z] in which the lamp of a post hangs. */
const sideOf = ([x, , z]) => { const a = x * 1.7 + z * 0.9; return [Math.cos(a), Math.sin(a)] }
export const lampOf = ([x, y, z]) => { const [a, b] = sideOf([x, y, z]); return [x + a * LAMP_OUT, y + LAMP_HIGH, z + b * LAMP_OUT] }

/** A stick like a shepherd's crook with a small lantern, which the town put into the snow for the way. path/TrailLights.js draws its light. */
export function addTrailPost(ctx, foot, near) {
  const [x, y, z] = foot
  const [a, b] = sideOf(foot)
  const p = (out, up) => [x + a * out, y + up, z + b * out]
  const line = [[0, -0.2], [0, 1.95], ...(near ? [[0.05, 2.14], [0.17, 2.24], [0.29, 2.18], [LAMP_OUT, 2.04]] : [[LAMP_OUT, 2.1]])]
  for (let i = 1; i < line.length; i++) beam(ctx.wood, p(...line[i - 1]), p(...line[i]), near ? 0.032 : 0.045, PINE)
  ctx.colliders.push({ x, z, r: 0.12 })
  if (!near) return
  const [lx, ly, lz] = lampOf(foot)
  // Red ribbon winds around the stick.
  for (let k = 0; k < 7; k++) beam(ctx.fabric, [x - 0.036, y + 0.25 + k * 0.2, z - 0.036], [x + 0.036, y + 0.33 + k * 0.2, z + 0.036], 0.03, RED)
  for (const h of [-0.19, 0.17]) ctx.metal.add(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 8), at([lx, ly + h, lz], 1), IRON)
  for (let k = 0; k < 4; k++) { const [c, s] = [Math.cos(k * 1.571 + 0.7) * 0.11, Math.sin(k * 1.571 + 0.7) * 0.11]; beam(ctx.metal, [lx + c, ly - 0.19, lz + s], [lx + c, ly + 0.17, lz + s], 0.009, IRON) }
  ctx.metal.add(new THREE.ConeGeometry(0.15, 0.13, 8), at([lx, ly + 0.25, lz], 1), IRON)
  ctx.laid.add(ball, at([lx, ly + 0.29, lz], 0.14, 0.08), SNOW)
  ctx.laid.add(ball, at(p(0.13, 2.27), 0.11, 0.06), SNOW)
  const random = rng(Math.round(x * 7 + z) + 9000)
  for (let k = 0; k < 9; k++) {
    const turn = k * 2.4
    const way = new THREE.Vector3(Math.cos(turn) * 0.26, -0.12 - random() * 0.22, Math.sin(turn) * 0.26)
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
    ctx.fabric.add(new THREE.ConeGeometry(0.06, 0.34, 4), m.setPosition(x + way.x * 0.5, y + 1.93 + way.y * 0.5, z + way.z * 0.5), FIR)
  }
  ribbonBow(ctx, [x + a * 0.09, y + 1.8, z + b * 0.09], [a, 0, b], 0.15)
  cone(ctx, [x - a * 0.12, y + 1.74, z - b * 0.12], 0.07)
}
