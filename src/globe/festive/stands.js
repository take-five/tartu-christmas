import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { beam } from '../../square/propFrame.js'
import { BAND, OWL, SWITCH } from '../wake/districts.js'
import { wrapInFir } from './fir.js'
import { COLOURS, bauble, berries, cone, crate, goldStar, ribbonBow, strawStar } from './trimmings.js'

const PALE = rgb('#c99a62')
const PINE = PALE.map((c) => c * 1.4)
const [SLATE, CHALK, BOOK] = ['#26443c', '#e8e4d4', '#8a3a44'].map(rgb)
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 12, 8)

/** The frame of a thing at a place that looks along `n`: at(s, y, d) is `s` to its side, `y` above the ground and `d` ahead. */
function frameAt([x, z], n, ground) {
  const r = [n[1], -n[0]]
  const floor = ground(x, z)
  return { x, z, n, r, floor, angle: Math.atan2(...n), at: (s, y, d = 0) => [x + r[0] * s + n[0] * d, floor + y, z + r[1] * s + n[1] * d] }
}
const boxOf = (f, [w, h, l], [s, y, d], tilt = 0) => [new THREE.BoxGeometry(w, h, l), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, f.angle, 0, 'YXZ')).setPosition(...f.at(s, y, d))]

/** Each of these stands looks at the player who comes along the way. */
const [TO_CORNER, TO_GILDI, TO_FOOT] = [[-0.44, 0.9], [0.68, 0.733], [0.5, -0.866]]
export const switchFrame = (ground) => frameAt(SWITCH, TO_CORNER, ground)
export const owlFrame = (ground) => frameAt(OWL, TO_GILDI, ground)
export const bandFrame = (ground) => frameAt(BAND, TO_FOOT, ground)
/** The floors of the two stands above the snow, and half the width and depth of that of the band, in metres. */
export const [DESK_HIGH, STAGE_HIGH, STAGE_HALF] = [0.7, 0.42, [2.5, 1.35]]

export function standsFir(ground) {
  const random = rng(810)
  const [post, desk, stage] = [switchFrame(ground), owlFrame(ground), bandFrame(ground)]
  const [w, d] = STAGE_HALF
  return [
    ...wrapInFir([post.at(0, 1.9), post.at(0, 2.75)], random, { radius: 0.24, each: 85, size: [0.28, 0.42], side: [post.n[0], 0, post.n[1]] }),
    ...wrapInFir([post.at(-0.3, 0.42), post.at(0.3, 0.42)], random, { radius: 0.26, each: 60, size: [0.28, 0.4], side: [post.n[0], 0, post.n[1]] }),
    ...wrapInFir([desk.at(-0.85, DESK_HIGH - 0.06, 0.62), desk.at(0.85, DESK_HIGH - 0.06, 0.62)], random, { radius: 0.14, each: 80, size: [0.24, 0.36], side: [0, 1, 0] }),
    ...wrapInFir([stage.at(-w, STAGE_HIGH, d), stage.at(w, STAGE_HIGH, d)], random, { radius: 0.17, each: 75, size: [0.28, 0.42], side: [0, 1, 0] }),
    ...wrapInFir([stage.at(-w, 2.95, -d), stage.at(-w * 0.5, 3.45, -d), stage.at(0, 3.62, -d), stage.at(w * 0.5, 3.45, -d), stage.at(w, 2.95, -d)], random, { radius: 0.2, each: 80, size: [0.3, 0.46], side: [0, 1, 0] }),
  ]
}

const snowOn = (ctx, f, [s, y, d], [a, b, c]) => ctx.laid.add(ball, new THREE.Matrix4().makeRotationY(f.angle).scale(new THREE.Vector3(a, b, c)).setPosition(...f.at(s, y, d)), SNOW)

/** The post with the lever for the garlands of the streets. The page draws the lever, see places/ruutli.js. */
export function addSwitchPost(ctx, ground, near) {
  const f = switchFrame(ground)
  const random = rng(811)
  beam(ctx.wood, f.at(0, -0.3), f.at(0, 2.85), 0.08, PINE)
  crate(ctx, f, [-0.4, 0.4], [-0.4, 0.4], 0.42, random, PALE)
  // A board with a gold rim behind the lever.
  ctx.paint.add(...boxOf(f, [0.52, 0.72, 0.07], [0, 1.36, 0.11]), COLOURS.RED)
  for (const [s, y, w, h] of [[0, 1.73, 0.58, 0.05], [0, 0.99, 0.58, 0.05], [-0.27, 1.36, 0.05, 0.76], [0.27, 1.36, 0.05, 0.76]]) ctx.metal.add(...boxOf(f, [w, h, 0.1], [s, y, 0.12]), COLOURS.GOLD)
  goldStar(ctx, f.at(0, 3.15), [f.n[0], 0, f.n[1]], 0.36)
  snowOn(ctx, f, [0, 2.88, 0], [0.24, 0.13, 0.24])
  ctx.field.add(...f.at(0, 2, 0.7), '#ffa050', 18, 8)
  ctx.colliders.push({ x: f.x, z: f.z, r: 0.42 })
  if (!near) return
  ribbonBow(ctx, f.at(0, 2.2, 0.3), [f.n[0], 0, f.n[1]], 0.32, { ends: 1.8 })
  for (let k = 0; k < 40; k++) { const a = k * 0.9; ctx.bulbs.add(...f.at(Math.cos(a) * 0.28, 1.95 + k * 0.021, Math.sin(a) * 0.28), [3, 1.7, 0.66], 0.034, 0.5) }
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4
    const spot = f.at(Math.cos(a) * 0.25, 2 + k * 0.08, Math.sin(a) * 0.25)
    if (k % 3) bauble(ctx, spot, 0.055, k % 2 ? COLOURS.RED : COLOURS.GOLD)
    else cone(ctx, spot, 0.08, 0.2, a)
    berries(ctx, f.at(Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4), 0.022, random)
  }
}

/** A small stage with a desk of books and a blackboard, where the owl gives a lecture in the open. */
export function addOwlStand(ctx, ground, near) {
  const f = owlFrame(ground)
  const random = rng(812)
  crate(ctx, f, [-0.95, 0.95], [-0.65, 0.65], DESK_HIGH, random, PALE)
  ctx.colliders.push({ ring: [[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7]].map(([s, d]) => { const [x, , z] = f.at(s, 0, d); return [x, z] }) })
  ctx.field.add(...f.at(0.3, 2.6, 1), '#ffb066', 26, 10)
  // The blackboard stands behind the owl.
  for (const s of [-0.75, 0.75]) beam(ctx.wood, f.at(s, DESK_HIGH - 0.1, -0.5), f.at(s, 3.1, -0.58), 0.045, PINE)
  ctx.paint.add(...boxOf(f, [1.7, 1.15, 0.05], [0, 2.42, -0.55]), SLATE)
  for (const y of [1.84, 3]) ctx.wood.add(...boxOf(f, [1.8, 0.07, 0.08], [0, y, -0.55]), PINE)
  snowOn(ctx, f, [0, 3.06, -0.55], [0.92, 0.09, 0.1])
  if (!near) return
  // A snowflake and a fir tree in chalk.
  const chalk = (a, b) => beam(ctx.paint, f.at(...a, -0.515), f.at(...b, -0.515), 0.011, CHALK)
  for (let k = 0; k < 6; k++) {
    const [c, s] = [Math.cos(k * 1.047), Math.sin(k * 1.047)]
    chalk([-0.42, 2.45], [-0.42 + c * 0.3, 2.45 + s * 0.3])
    for (const t of [-0.5, 0.5]) chalk([-0.42 + c * 0.18, 2.45 + s * 0.18], [-0.42 + c * 0.18 + 0.1 * Math.cos(k * 1.047 + t), 2.45 + s * 0.18 + 0.1 * Math.sin(k * 1.047 + t)])
  }
  for (const [y, w] of [[2.12, 0.3], [2.35, 0.22], [2.55, 0.15]]) { chalk([0.4 - w, y], [0.4, y + 0.3]); chalk([0.4, y + 0.3], [0.4 + w, y]); chalk([0.4 - w, y], [0.4 + w, y]) }
  // Books beside the owl.
  for (let k = 0; k < 5; k++) {
    ctx.paint.add(...boxOf(f, [0.4 - k * 0.03, 0.085, 0.3], [0.68, DESK_HIGH + 0.05 + k * 0.09, 0.2]), [BOOK, COLOURS.GOLD, SLATE, COLOURS.DEEP, BOOK][k])
    ctx.paint.add(...boxOf(f, [0.36 - k * 0.03, 0.06, 0.29], [0.7, DESK_HIGH + 0.05 + k * 0.09, 0.22]), CHALK)
  }
  ribbonBow(ctx, f.at(0, DESK_HIGH - 0.1, 0.8), [f.n[0], 0, f.n[1]], 0.28, { ends: 1.5 })
  for (let k = 0; k < 26; k++) ctx.bulbs.add(...f.at(-0.9 + k * 0.072, DESK_HIGH - 0.05 + 0.08 * Math.sin(k * 2.1), 0.76), [3, 1.7, 0.66], 0.034, 0.5)
}

/** A low wooden stage below a bow of fir for the band at the foot of the hill. */
export function addBandStage(ctx, ground, near) {
  const f = bandFrame(ground)
  const random = rng(813)
  const [w, d] = STAGE_HALF
  crate(ctx, f, [-w, w], [-d, d], STAGE_HIGH, random, PALE)
  ctx.colliders.push({ ring: [[-w, -d], [w, -d], [w, d], [-w, d]].map(([s, e]) => { const [x, , z] = f.at(s, 0, e); return [x, z] }) })
  for (const s of [-w, w]) beam(ctx.wood, f.at(s, 0, -d), f.at(s, 3, -d), 0.07, PINE)
  const bow = [[-w, 2.95], [-w * 0.5, 3.45], [0, 3.62], [w * 0.5, 3.45], [w, 2.95]]
  for (let k = 1; k < bow.length; k++) beam(ctx.wood, f.at(...bow[k - 1], -d), f.at(...bow[k], -d), 0.055, PINE)
  // A cloth with stripes hangs behind the band.
  for (let k = 0; k < 12; k++) ctx.fabric.add(...boxOf(f, [(w * 2) / 12, 2.15, 0.03], [-w + ((k + 0.5) * w * 2) / 12, 1.75, -d + 0.02 + 0.03 * Math.sin(k * 1.9)]), k % 2 ? COLOURS.DEEP : [0.62, 0.5, 0.36])
  for (const s of [-1.4, 1.4]) ctx.field.add(...f.at(s, 2.6, 0.4), '#ffa552', 26, 11)
  snowOn(ctx, f, [0, 3.72, -d], [1.7, 0.13, 0.2])
  if (!near) return
  goldStar(ctx, f.at(0, 4.15, -d), [f.n[0], 0, f.n[1]], 0.5)
  for (const s of [-w, w]) ribbonBow(ctx, f.at(s, 2.8, -d + 0.25), [f.n[0], 0, f.n[1]], 0.36, { ends: 2 })
  for (const s of [-1.3, 1.3]) strawStar(ctx, f.at(s, 3.1, -d + 0.2), [f.n[0], 0, f.n[1]], 0.24)
  for (let k = 0; k < 60; k++) {
    const t = (k / 59) * (bow.length - 1)
    const i = Math.min(bow.length - 2, Math.floor(t))
    const [a, b] = [bow[i], bow[i + 1]]
    ctx.bulbs.add(...f.at(a[0] + (b[0] - a[0]) * (t - i), a[1] + (b[1] - a[1]) * (t - i) + 0.16 * Math.sin(k * 2.2), -d + 0.2), [3.2, 1.8, 0.7], 0.038, 0.5)
    ctx.bulbs.add(...f.at(-w + (k / 59) * 2 * w, STAGE_HIGH + 0.08 * Math.sin(k * 2.7), d + 0.17), k % 5 ? [3, 1.7, 0.66] : [3, 0.6, 0.5], 0.034, 0.5)
  }
}
