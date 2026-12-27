import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { beam } from '../../square/propFrame.js'
import { LANTERN } from '../wake/districts.js'
import { wrapInFir } from './fir.js'
import { COLOURS, bauble, berries, cone, crate, hook, ribbonBow } from './trimmings.js'

const PALE = rgb('#c99a62')
const IRON = rgb('#3a3036')
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 12, 8)
const at = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)
/** The top of the box, and the glass above it, in metres. */
const [BOX, FROM, TO] = [0.62, 0.78, 2.05]
/** It stands across the way to the bridge. */
const [N, R] = [[-0.908, 0.418], [-0.418, -0.908]]

const frameOf = (ground) => {
  const [x, z] = LANTERN
  const floor = ground(x, z)
  return { x, z, n: N, r: R, angle: Math.atan2(...N), at: (s, y, d) => [x + R[0] * s + N[0] * d, floor + y, z + R[1] * s + N[1] * d] }
}

/** Fir on the box around the foot of the lantern. */
export function lanternFir(ground) {
  const f = frameOf(ground)
  const ring = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return f.at(Math.cos(a) * 0.52, BOX + 0.08, Math.sin(a) * 0.52) })
  return wrapInFir(ring, rng(51), { radius: 0.17, each: 75, size: [0.28, 0.42], side: [0, 1, 0] })
}

/** A lantern as high as a person at the head of Kaarsild, on a box with fir. Its light goes on with the wave that starts here. */
export function addBigLantern(ctx, ground, near) {
  const f = frameOf(ground)
  const random = rng(52)
  const sides = 6
  const p = (k, r, y) => { const a = (k / sides) * Math.PI * 2; return f.at(Math.cos(a) * r, y, Math.sin(a) * r) }
  crate(ctx, f, [-0.56, 0.56], [-0.56, 0.56], BOX, random, PALE)
  const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), near ? 18 : 6)
  const foot = f.at(0, 0, 0)
  ctx.glow.add(lathe([[0.26, FROM], [0.36, FROM + 0.3], [0.37, TO - 0.35], [0.28, TO]]), at(foot, 1), [2.3, 1.12, 0.36])
  ctx.glow.add(ball, at(f.at(0, (FROM + TO) / 2 - 0.05, 0), 0.39, 0.3, 0.39), [4.6, 2.5, 0.8])
  ctx.metal.add(lathe([[0, BOX], [0.42, BOX], [0.42, BOX + 0.06], [0.3, FROM + 0.02]]), at(foot, 1), IRON)
  ctx.metal.add(lathe([[0.5, TO - 0.03], [0.46, TO + 0.05], [0.24, TO + 0.32], [0.17, TO + 0.36], [0.17, TO + 0.46], [0.08, TO + 0.54], [0, TO + 0.55]]), at(foot, 1), IRON)
  ctx.laid.add(lathe([[0.52, TO + 0.0], [0.51, TO + 0.12], [0.3, TO + 0.4], [0.2, TO + 0.5], [0.12, TO + 0.62], [0, TO + 0.65]]), at(foot, 1), SNOW)
  for (let k = 0; k < sides; k++) {
    beam(ctx.metal, p(k, 0.33, FROM - 0.02), p(k, 0.4, FROM + 0.3), 0.017, IRON)
    beam(ctx.metal, p(k, 0.4, FROM + 0.3), p(k, 0.41, TO - 0.35), 0.017, IRON)
    beam(ctx.metal, p(k, 0.41, TO - 0.35), p(k, 0.35, TO), 0.017, IRON)
  }
  for (const y of [FROM + 0.3, TO - 0.35]) ctx.metal.add(new THREE.TorusGeometry(0.39, 0.016, 5, 24).rotateX(Math.PI / 2), at(f.at(0, y, 0), 1), COLOURS.GOLD)
  ctx.metal.add(new THREE.TorusGeometry(0.13, 0.018, 6, 18), hook(f.at(0, TO + 0.72, 0), [N[0], 0, N[1]]), COLOURS.GOLD)
  ctx.field.add(...f.at(0, 1.6, 1), '#ff9c48', 34, 13)
  ctx.field.add(...f.at(0, 1.6, -1), '#ff9c48', 34, 13)
  ctx.colliders.push({ x: f.x, z: f.z, r: 0.62 })
  if (!near) return
  for (const k of [-1, 1]) ribbonBow(ctx, f.at(0, BOX + 0.1, 0.66 * k), [N[0] * k, 0, N[1] * k], 0.3, { ends: 1.6 })
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4
    const spot = f.at(Math.cos(a) * 0.62, BOX + 0.12 + 0.05 * (k % 3), Math.sin(a) * 0.62)
    if (k % 3) bauble(ctx, spot, random.range(0.05, 0.08), k % 2 ? COLOURS.RED : COLOURS.GOLD)
    else cone(ctx, spot, 0.1, 0.3, a)
    berries(ctx, f.at(Math.cos(a + 1.2) * 0.6, BOX + 0.2, Math.sin(a + 1.2) * 0.6), 0.024, random)
    ctx.bulbs.add(...f.at(Math.cos(a + 0.6) * 0.64, BOX + 0.1 + 0.1 * (k % 2), Math.sin(a + 0.6) * 0.64), [3, 1.7, 0.66], 0.034, 0.5)
  }
}
