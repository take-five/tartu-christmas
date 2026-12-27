import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { beam } from '../../square/propFrame.js'
import { lanternHead } from '../../city/lampPosts.js'
import { GREAT_BELL } from '../wake/districts.js'
import { wrapInFir } from './fir.js'
import { COLOURS, bauble, berries, cone, crate, goldStar, mistletoe, ribbonBow, strawStar } from './trimmings.js'

const PALE = rgb('#c99a62')
const PINE = PALE.map((c) => c * 1.4)
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 12, 8)
/** Half the width of the frame, the height of its beam, and how far its legs stand apart, in metres. */
const [HALF, HIGH, APART] = [2.35, 4.75, 1.15]
/** The frame stands across the nave, and the bell swings along it. */
const [N, R] = [[0.9991, 0.0417], [0.0417, -0.9991]]

const frameOf = (ground) => {
  const [x, z] = GREAT_BELL
  const floor = ground(x, z)
  return { x, z, n: N, r: R, angle: Math.atan2(...N), at: (s, y, d = 0) => [x + R[0] * s + N[0] * d, floor + y, z + R[1] * s + N[1] * d] }
}

/** The place of the bell below the beam, and that of its rope, which hangs before the frame. */
export function bellFramePlaces(ground) {
  const f = frameOf(ground)
  return { bell: f.at(0, HIGH - 0.12), n: N, rope: f.at(1.62, HIGH - 0.35, 0.5) }
}

export function frameFir(ground) {
  const f = frameOf(ground)
  const random = rng(61)
  const side = [N[0], 0, N[1]]
  return [
    ...wrapInFir([f.at(-HALF - 0.5, HIGH + 0.05), f.at(HALF + 0.5, HIGH + 0.05)], random, { radius: 0.36, each: 95, size: [0.36, 0.56], side, open: (_, a) => Math.sin(a) > 0.75 }),
    ...[-1, 1].flatMap((k) => wrapInFir([f.at(k * HALF, HIGH - 1.5), f.at(k * HALF, HIGH + 0.2)], random, { radius: 0.36, each: 80, size: [0.32, 0.5], side })),
    ...[-1, 1].flatMap((k) => [-1, 1].flatMap((d) => wrapInFir([f.at(k * HALF - 0.3, 0.5, d * APART), f.at(k * HALF + 0.3, 0.5, d * APART)], random, { radius: 0.28, each: 60, size: [0.3, 0.44], side }))),
  ]
}

/** A wooden frame for the great bell, put up in the ruins for Christmas. The bell and its rope are drawn by the page. */
export function addBellFrame(ctx, ground, near) {
  const f = frameOf(ground)
  const random = rng(62)
  const wood = (a, b, k, dim = 1) => beam(ctx.wood, f.at(...a), f.at(...b), k, PINE.map((c) => c * dim))
  wood([-HALF - 0.55, HIGH], [HALF + 0.55, HIGH], 0.13)
  for (const k of [-1, 1]) {
    for (const d of [-1, 1]) {
      wood([k * HALF, -0.2, d * APART], [k * HALF, HIGH, d * 0.1], 0.1)
      ctx.colliders.push({ x: f.at(k * HALF, 0, d * APART)[0], z: f.at(k * HALF, 0, d * APART)[2], r: 0.42 })
      crate(ctx, { ...f, at: (s, y, e) => f.at(k * HALF + s, y, d * APART + e) }, [-0.4, 0.4], [-0.4, 0.4], 0.46, random, PALE)
      wood([k * HALF, HIGH - 1.5, d * 0.45], [k * (HALF - 1.1), HIGH - 0.08, 0], 0.055, 0.85)
    }
    wood([k * HALF, 1.5, -0.85], [k * HALF, 1.5, 0.85], 0.06, 0.9)
    wood([k * HALF, 2.9, -0.5], [k * HALF, 2.9, 0.5], 0.05, 0.9)
  }
  wood([1.62, HIGH - 0.1, 0], [1.62, HIGH - 0.22, 0.62], 0.05)
  const cushion = new THREE.Matrix4().makeRotationY(f.angle).scale(new THREE.Vector3(HALF + 0.5, 0.17, 0.28)).setPosition(...f.at(0, HIGH + 0.4))
  ctx.laid.add(ball, cushion, SNOW)
  for (const k of [-1, 1]) for (const d of [-0.75, 0.75]) {
    const [x, y, z] = f.at(k * (HALF - 0.1), 1.98, d)
    lanternHead(ctx, x, y, z, near, [4.4, 2.3, 0.8])
    ctx.field.add(x, y + 0.2, z + 0.01, '#ff9c48', 20, 11)
  }
  ctx.field.add(...f.at(0, 1.4, 1.7), '#ffb060', 22, 10)
  ctx.field.add(...f.at(0, 1.4, -1.7), '#ffb060', 22, 10)
  if (!near) return
  for (const d of [-1, 1]) {
    const facing = [N[0] * d, 0, N[1] * d]
    const p = (s, y, out = 0.42) => f.at(s, y, out * d)
    ribbonBow(ctx, p(0, HIGH + 0.28, 0.46), facing, 0.62, { ends: 0.9 })
    for (const k of [-1, 1]) {
      ribbonBow(ctx, p(k * HALF, HIGH - 0.85), facing, 0.42, { ends: 2.2 })
      strawStar(ctx, p(k * 1.35, HIGH + 0.06), facing, 0.3)
      goldStar(ctx, p(k * HALF, HIGH + 0.75, 0.05), facing, 0.42)
    }
    for (let i = 0; i < 26; i++) {
      const s = -HALF - 0.4 + (i / 25) * (2 * HALF + 0.8)
      const y = HIGH + random.range(-0.24, 0.24)
      if (i % 4 === 0) cone(ctx, p(s, y - 0.1), 0.12, 0.2, i)
      else if (i % 4 < 3) bauble(ctx, p(s, y), random.range(0.07, 0.1), i % 2 ? COLOURS.RED : COLOURS.GOLD)
      berries(ctx, p(s + 0.08, y + 0.05), 0.03, random)
    }
  }
  mistletoe(ctx, f.at(-1.62, HIGH - 0.2, 0.3), 0.32, random)
  for (let k = 0; k < 260; k++) {
    const t = k / 260
    const a = t * 150
    if (t < 0.6) ctx.bulbs.add(...f.at(-HALF - 0.5 + (t / 0.6) * (2 * HALF + 1), HIGH + 0.05 + 0.44 * Math.sin(a), 0.44 * Math.cos(a)), k % 5 ? [3, 1.7, 0.66] : [3, 0.95, 0.4], 0.038, 0.5)
    else {
      // Two strings wind down each leg.
      const [leg, u] = [Math.floor((t - 0.6) * 10) % 4, ((t - 0.6) * 10) % 1]
      const [s, d] = [leg < 2 ? -1 : 1, leg % 2 ? -1 : 1]
      ctx.bulbs.add(...f.at(s * HALF + 0.17 * Math.cos(u * 40), HIGH - u * (HIGH - 0.6), d * (0.1 + u * (APART - 0.15)) + 0.17 * Math.sin(u * 40)), [3, 1.7, 0.66], 0.034, 0.5)
    }
  }
}
