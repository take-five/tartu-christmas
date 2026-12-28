import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { beam } from '../../square/propFrame.js'
import { COLOURS, goldStar, ribbonBow } from './trimmings.js'

const PINE = rgb('#c99a62').map((c) => c * 1.4)
const SNOW = [0.8, 0.82, 0.92]
const WARM = [3, 1.7, 0.66]
const ball = new THREE.SphereGeometry(1, 10, 7)
const at = (x, y, z, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)

/** A gate `{ posts, high }` that the town puts up for a game: two posts with stripes, a rope with small flags and lamps, and a star in the middle. A low one without the star is a fence. */
export function addGate(ctx, { posts, high, hasStar = true }, ground, near) {
  const [[px, pz], [qx, qz]] = posts
  const wide = Math.hypot(qx - px, qz - pz)
  // The direction through the gate.
  const [nx, nz] = [(pz - qz) / wide, (qx - px) / wide]
  const feet = posts.map(([x, z]) => [x, ground(x, z), z])
  const top = Math.max(...feet.map(([, y]) => y)) + high
  for (const [x, y, z] of feet) {
    beam(ctx.wood, [x, y - 0.3, z], [x, top + 0.1, z], 0.075, PINE)
    ctx.laid.add(ball, at(x, top + 0.14, z, 0.17, 0.1), SNOW)
    ctx.colliders.push({ x, z, r: 0.12 })
    ctx.field.add(x, top - 0.6, z, '#ffa552', 26, 10)
    if (!near) continue
    for (let k = 0; k < Math.round(high * 3.75); k++) beam(ctx.fabric, [x - 0.08, y + 0.2 + k * 0.24, z - 0.08], [x + 0.08, y + 0.32 + k * 0.24, z + 0.08], 0.05, COLOURS.RED)
    ribbonBow(ctx, [x - nx * 0.12, top - 0.35, z - nz * 0.12], [-nx, 0, -nz], 0.3, { ends: 1.8 })
  }
  const [[ax, , az], [bx, , bz]] = feet
  const rope = (t) => [ax + (bx - ax) * t, top - 1.1 * 4 * t * (1 - t) * 0.5, az + (bz - az) * t]
  const parts = Math.round(wide * 2.6)
  for (let k = 0; k < parts; k++) {
    const [a, b] = [rope(k / parts), rope((k + 1) / parts)]
    beam(ctx.fabric, a, b, 0.018, PINE)
    ctx.bulbs.add(a[0], a[1] + 0.06, a[2], WARM, 0.05, 0.5)
    const flag = [a, b, [(a[0] + b[0]) / 2, a[1] - 0.42, a[2]]]
    for (const n of [-1, 1]) ctx.fabric.poly((n > 0 ? [flag[0], flag[2], flag[1]] : flag).map(([x, y, z]) => [x + nx * n * 0.004, y, z + nz * n * 0.004]), [nx * n, 0, nz * n], k % 2 ? COLOURS.RED : [0.8, 0.72, 0.56])
  }
  if (!hasStar) return
  const [x, y, z] = rope(0.5)
  for (const n of [-1, 1]) goldStar(ctx, [x, y + 0.5, z], [nx * n, 0, nz * n], 0.45)
}
