import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { beam, floorUnder, propFrame } from '../../square/propFrame.js'
import { ROPE } from '../square/plan.js'
import { wrapInFir } from './fir.js'
import { COLOURS, bauble, berries, cone, crate, goldStar, ribbonBow, strawStar } from './trimmings.js'

const PALE = rgb('#c99a62')
const PINE = PALE.map((c) => c * 1.5)
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 12, 8)
const at = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)
/** The height of the arm, in metres. */
const HIGH = 4.1

/** p(a, y, d) is a point beside the post: `a` metres to the side of the rope, `y` above the snow and `d` to the river. The rope is at `out`. */
function frameOf(ground) {
  const f = propFrame(ROPE.post.u, ROPE.post.v, 1, 0)
  const floor = floorUnder(f, 0.5, 0.5, ground)
  const rope = propFrame(ROPE.u, ROPE.v, 1, 0)
  const across = (rope.x - f.x) * f.r[0] + (rope.z - f.z) * f.r[1]
  const side = Math.sign(across)
  return { f, floor, out: Math.abs(across), p: (a, y, d = 0) => f.at(a * side, floor + y, d) }
}

/** Where the rope hangs from the arm of the post, [x, y, z]. */
export function ropePlace(ground) {
  const { p, out } = frameOf(ground)
  return p(out, HIGH - 0.25)
}

/** Fir around the head of the post, along its arm and in the box at its foot. */
export function ropeFir(ground) {
  const { f, p } = frameOf(ground)
  const random = rng(77)
  const side = [f.n[0], 0, f.n[1]]
  return [
    ...wrapInFir([p(0, 2.9), p(0, HIGH + 0.25)], random, { radius: 0.24, each: 85, size: [0.3, 0.46], side }),
    ...wrapInFir([p(0, HIGH), p(1.12, HIGH)], random, { radius: 0.15, each: 70, size: [0.26, 0.4], side }),
    ...wrapInFir([p(-0.36, 0.5), p(0.36, 0.5)], random, { radius: 0.3, each: 60, size: [0.3, 0.44], side }),
  ]
}

/** A decorated wooden post for the days of the market. The rope of the town hall bell hangs from its arm. */
export function addRopePost(ctx, ground) {
  const { f, floor, out, p } = frameOf(ground)
  const random = rng(31)
  beam(ctx.wood, p(0, -0.3), p(0, HIGH + 0.45), 0.085, PINE)
  beam(ctx.wood, p(0, HIGH), p(1.2, HIGH), 0.06, PINE)
  beam(ctx.wood, p(0, HIGH - 0.75), p(0.62, HIGH - 0.04), 0.045, PINE)
  crate(ctx, { ...f, at: (a, y, d) => f.at(a, floor + y, d) }, [-0.46, 0.46], [-0.46, 0.46], 0.5, random, PALE)
  // A wide red ribbon winds up the post, as on a stick of sugar.
  const ribbon = Array.from({ length: 45 }, (_, i) => { const a = (i / 44) * 5 * Math.PI * 2; return p(Math.cos(a) * 0.115, 0.6 + (i / 44) * 2.3, Math.sin(a) * 0.115) })
  for (let k = 1; k < ribbon.length; k++) beam(ctx.fabric, ribbon[k - 1], ribbon[k], 0.042, COLOURS.RED)
  ctx.metal.add(new THREE.TorusGeometry(0.11, 0.028, 6, 16), new THREE.Matrix4().makeRotationY(f.angle).setPosition(...p(out, HIGH - 0.14)), COLOURS.GOLD)
  for (const k of [-1, 1]) {
    const facing = [f.n[0] * k, 0, f.n[1] * k]
    ribbonBow(ctx, p(0, HIGH - 0.35, 0.27 * k), facing, 0.32, { ends: 2 })
    strawStar(ctx, p(0.6, HIGH + 0.02, 0.22 * k), facing, 0.17)
    goldStar(ctx, p(0, HIGH + 0.9), facing, 0.36)
  }
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4
    const spot = k < 7 ? p(Math.cos(a) * 0.27, 3.05 + k * 0.15, Math.sin(a) * 0.27) : p(0.25 + 0.17 * (k - 7), HIGH - 0.16, 0.12 * Math.cos(a))
    if (k % 3) bauble(ctx, spot, random.range(0.05, 0.075), k % 2 ? COLOURS.RED : COLOURS.GOLD)
    else cone(ctx, spot, 0.09, 0.2, a)
    berries(ctx, p(Math.cos(a + 1) * 0.25, 3 + k * 0.1, Math.sin(a + 1) * 0.25), 0.022, random)
  }
  for (let k = 0; k < 70; k++) {
    const t = k / 70
    const a = t * 34
    const spot = t < 0.62 ? p(Math.cos(a) * 0.3, 2.85 + t * 2.4, Math.sin(a) * 0.3) : p(((t - 0.62) / 0.38) * 1.15, HIGH + Math.sin(a) * 0.2, Math.cos(a) * 0.2)
    ctx.bulbs.add(...spot, random() < 0.75 ? [3, 1.7, 0.66] : [3, 0.95, 0.4], 0.034, 0.5)
  }
  ctx.laid.add(ball, at(p(0, HIGH + 0.42), 0.27, 0.16), SNOW)
  ctx.laid.add(ball, new THREE.Matrix4().makeRotationY(f.angle).scale(new THREE.Vector3(0.5, 0.08, 0.15)).setPosition(...p(0.65, HIGH + 0.17)), SNOW)
  ctx.field.add(...p(0.5, 2.6, 0.7), '#ffa050', 14, 8)
  ctx.colliders.push({ x: f.x, z: f.z, r: 0.5 })
}
