import * as THREE from 'three'
import { crownRadius, outline } from '../../city/spruce/size.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { smallSpruce } from '../../geo/spruce.js'
import { rng } from '../../random.js'
import { beam } from '../../square/propFrame.js'
import { heap } from '../magic/drifts.js'
import { COLOURS, bauble, berries, crate, goldStar, ribbonBow } from './trimmings.js'

const [PALE, BARK, CUT, CHAR] = ['#c99a62', '#4a3428', '#c49660', '#2a1a14'].map(rgb)
const PINE = PALE.map((c) => c * 1.4)
const SNOW = [0.8, 0.82, 0.92]
const [WARM, ROSE] = [[3, 1.7, 0.66], [3, 0.7, 0.5]]
const ball = new THREE.SphereGeometry(1, 10, 7)
/** The frame of a box whose front looks east. */
const frameAt = (x, y, z) => ({ x, z, n: [1, 0], r: [0, -1], angle: Math.PI / 2, at: (s, up, d = 0) => [x + d, y + up, z - s] })
const at = (x, y, z, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)

/** Logs that burn from their cut top, as people in the north light them in winter, [x, z]. They stand along the slope and the path to the ruins. */
export const FIRES = [
  [-139.8, 36.5], [-138.4, 49], [-139.6, 61.5], [-142.2, 71.5], [-142.6, 79.5], [-127.6, 36.5], [-127.4, 49], [-128.2, 67.5], [-129.8, 75.5], [-130.4, 80.5],
  [-372.4, 68.2], [-377.6, 73.2], [-388.6, 59.4], [-398.4, 55.2], [-406.8, 43.4], [-413.2, 24.4], [-420.6, 27], [-428.8, 10.8], [-438, 4.1],
]

/** Fir trees in wooden boxes with strings of light. The squirrel steals from the one of its scene. Those `isInStreet` give no light to the walls, because the lamps of the houses are bright. */
const isInStreet = true
export const SQUIRREL_TREE = { at: [-397.5, 37.5], height: 3.3 }
export const TREES = [
  { at: [-141.5, 30.5], height: 2.9 }, { at: [-125.6, 31.5], height: 2.5 }, SQUIRREL_TREE,
  { at: [-229.4, 31.3], height: 2.6, isInStreet }, { at: [-238.2, 34.3], height: 2.2, isInStreet }, { at: [-247.6, 37.7], height: 2.7, isInStreet }, { at: [-257.4, 41.2], height: 2.4, isInStreet },
  { at: [-373.6, 61.5], height: 2.7 }, { at: [-416.4, 36.6], height: 2.8 }, { at: [-431.4, 20], height: 2.4 },
]
/** The gate at the end of the race: both posts [x, z], and the height of its rope. */
export const FINISH = { posts: [[-137.9, 29.4], [-128, 29.4]], high: 3.3 }
/** The paths of people do not cross the race: circles as in square/plan.js. */
export const RACE = [26, 31, 38, 45, 52, 59, 66, 73].map((z) => ({ at: [-133.4, z], r: 5 }))
/** Half the width of a box, and the radius of a log, in metres. */
export const [BOX, LOG] = [0.42, 0.17]
/** The top of a log, where the flame is. */
export const FLAME = 0.78

export function addFire(ctx, [x, z], ground, near) {
  const y = ground(x, z)
  ctx.wood.add(new THREE.CylinderGeometry(LOG * 0.94, LOG, 0.9, near ? 12 : 6), at(x, y + 0.33, z), BARK)
  ctx.field.add(x, y + 1.25, z, '#ff9a45', 85, 16)
  ctx.colliders.push({ x, z, r: LOG + 0.08 })
  if (!near) return
  const turn = x * 1.3
  ctx.wood.add(new THREE.CylinderGeometry(LOG * 0.9, LOG * 0.9, 0.02, 12), at(x, y + 0.785, z), CUT)
  // The cross of the saw, with fire in it.
  for (const a of [turn, turn + Math.PI / 2]) {
    const m = new THREE.Matrix4().makeRotationY(a)
    ctx.glow.add(new THREE.BoxGeometry(LOG * 1.92, 0.42, 0.035), m.clone().setPosition(x, y + 0.6, z), [5, 1.7, 0.3])
    ctx.wood.add(new THREE.BoxGeometry(LOG * 1.8, 0.012, 0.09), m.setPosition(x, y + 0.797, z), CHAR)
  }
  heap(ctx.laid, [x, z], ground, 0.55, 0.16)
}

/** Strings of light around a crown: `r(t)` is its radius at a share of its height. */
function strings(ctx, [x, y, z], height, r, count, turns, size) {
  for (let k = 0; k < count; k++) {
    const t = 1 - Math.sqrt(1 - (k + 0.5) / count)
    const a = t * turns * Math.PI * 2 + k * 0.02
    ctx.bulbs.add(x + Math.cos(a) * r(t), y + t * height, z + Math.sin(a) * r(t), k % 6 ? WARM : ROSE, size, 0.5)
  }
}

export function addHillTree(ctx, { at: [x, z], height, isInStreet }, ground, near) {
  const random = rng(Math.round(x * 13 + z * 7) + 5000)
  const y = ground(x, z)
  crate(ctx, frameAt(x, y, z), [-BOX, BOX], [-BOX, BOX], 0.42, random, PALE)
  smallSpruce(ctx, x, y + 0.3, z, height, random)
  const r = (t) => height * 0.33 * (1 - t) + 0.05
  strings(ctx, [x, y + 0.3 + height * 0.08, z], height * 0.9, r, near ? Math.round(height * 34) : Math.round(height * 14), 5, 0.04)
  for (const n of [[1, 0, 0], [0, 0, 1]]) for (const k of [-1, 1]) goldStar(ctx, [x, y + height + 0.42, z], n.map((c) => c * k), 0.24)
  if (!isInStreet) for (const [dx, dz] of [[0.9, 0.6], [-0.9, -0.6]]) ctx.field.add(x + dx, y + 1.5, z + dz, '#ffad5c', 40, 11)
  ctx.colliders.push({ x, z, r: BOX + 0.1 })
  if (!near) return
  for (let k = 0; k < 26; k++) {
    const t = 0.05 + 0.8 * (k / 26)
    const a = k * 2.4
    const spot = [x + Math.cos(a) * r(t) * 0.98, y + 0.24 + height * (0.08 + 0.9 * t), z + Math.sin(a) * r(t) * 0.98]
    if (k % 5 === 4) berries(ctx, spot, 0.028, random)
    else bauble(ctx, spot, 0.055 + 0.02 * random(), k % 2 ? COLOURS.RED : COLOURS.GOLD)
    if (k % 3 === 0) ctx.laid.add(ball, at(x + Math.cos(a + 1) * r(t) * 0.8, spot[1] + 0.05, z + Math.sin(a + 1) * r(t) * 0.8, 0.17, 0.05), SNOW)
  }
  heap(ctx.laid, [x, z], ground, 0.85, 0.14)
}

/** Strings of light on a spruce that grows beside the slope. `tree` is one of the tile. */
export const SPRUCE = [-147.6, 38.5]
export function lightSpruce(ctx, tree, near) {
  const { x, z, base = 0.12, height } = tree
  const y = tree.y + base
  const radius = crownRadius(tree)
  strings(ctx, [x, y + 0.3, z], (height - base) * 0.96, (t) => radius * outline(t) * 0.97 + 0.06, near ? 260 : 110, 8, 0.055)
  for (const n of [[1, 0, 0], [0, 0, 1]]) for (const k of [-1, 1]) goldStar(ctx, [x, tree.y + height + 0.25, z], n.map((c) => c * k), 0.42)
  for (const a of [0, 2.1, 4.2]) ctx.field.add(x + Math.cos(a) * (radius + 0.5), tree.y + 1.8, z + Math.sin(a) * (radius + 0.5), '#ffad5c', 26, 11)
}

/** The gate of the race: two posts with stripes, a rope with small flags and lamps, and a star in the middle. */
export function addFinish(ctx, ground, near) {
  const { posts, high } = FINISH
  const feet = posts.map(([x, z]) => [x, ground(x, z), z])
  const top = Math.max(...feet.map(([, y]) => y)) + high
  for (const [x, y, z] of feet) {
    beam(ctx.wood, [x, y - 0.3, z], [x, top + 0.1, z], 0.075, PINE)
    ctx.laid.add(ball, at(x, top + 0.14, z, 0.17, 0.1), SNOW)
    ctx.colliders.push({ x, z, r: 0.12 })
    ctx.field.add(x, top - 0.6, z - 0.5, '#ffa552', 26, 10)
    if (!near) continue
    for (let k = 0; k < 12; k++) beam(ctx.fabric, [x - 0.08, y + 0.2 + k * 0.24, z - 0.08], [x + 0.08, y + 0.32 + k * 0.24, z + 0.08], 0.05, COLOURS.RED)
    ribbonBow(ctx, [x, top - 0.35, z - 0.12], [0, 0, -1], 0.3, { ends: 1.8 })
  }
  const [[ax, , az], [bx, , bz]] = feet
  const rope = (t) => [ax + (bx - ax) * t, top - 1.1 * 4 * t * (1 - t) * 0.5, az + (bz - az) * t]
  const parts = 26
  for (let k = 0; k < parts; k++) {
    const [a, b] = [rope(k / parts), rope((k + 1) / parts)]
    beam(ctx.fabric, a, b, 0.018, PINE)
    ctx.bulbs.add(a[0], a[1] + 0.06, a[2], WARM, 0.05, 0.5)
    const flag = [a, b, [(a[0] + b[0]) / 2, a[1] - 0.42, a[2]]]
    for (const n of [-1, 1]) ctx.fabric.poly((n > 0 ? [flag[0], flag[2], flag[1]] : flag).map(([x, y, z]) => [x, y, z + n * 0.004]), [0, 0, n], k % 2 ? COLOURS.RED : [0.8, 0.72, 0.56])
  }
  const [x, y, z] = rope(0.5)
  for (const n of [-1, 1]) goldStar(ctx, [x, y + 0.5, z], [0, 0, n], 0.45)
}

/** Strings of light lie on the snow on both sides of the race, so that the whole slope is in sight from the street. */
const SIDES = [[[-137.6, 31], [-137.3, 45], [-136.3, 53]], [[-138.6, 61.5], [-140.4, 72], [-141, 78.5]], [[-128.6, 31], [-128.7, 45], [-128.4, 58], [-130, 66]], [[-131.7, 74], [-131.9, 79.5]]]
export function addSides(ctx, ground) {
  for (const side of SIDES) side.slice(1).forEach((b, i) => {
    const a = side[i]
    const count = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.55)
    for (let k = 0; k < count; k++) {
      const [x, z] = [0, 1].map((c) => a[c] + ((b[c] - a[c]) * k) / count)
      ctx.bulbs.add(x + 0.12 * Math.sin(k * 1.7), ground(x, z) + 0.12, z, k % 6 ? WARM : ROSE, 0.06, 0.5)
    }
  })
}

/** A box with a pot of tea and mugs, for the monk in the ruins, [x, z]. */
export const TEA = [-449.7, -25.6]
export function addTeaTable(ctx, ground, near) {
  const [x, z] = TEA
  const y = ground(x, z)
  crate(ctx, frameAt(x, y, z), [-0.5, 0.5], [-0.36, 0.36], 0.6, rng(1234), PALE)
  ctx.colliders.push({ x, z, r: 0.6 })
  ctx.field.add(x, y + 1.4, z + 0.5, '#ffb066', 22, 8)
  if (!near) return
  ctx.fabric.add(new THREE.CylinderGeometry(0.42, 0.46, 0.05, 20), at(x, y + 0.66, z), COLOURS.RED)
  const pot = (geometry, dx, dy, dz, colour) => ctx.paint.add(geometry, at(x + dx, y + 0.69 + dy, z + dz), colour)
  const blue = rgb('#3f6f8e')
  pot(new THREE.SphereGeometry(0.17, 16, 12), 0, 0.15, 0, blue)
  pot(new THREE.SphereGeometry(0.035, 8, 6), 0, 0.35, 0, COLOURS.GOLD)
  pot(new THREE.CylinderGeometry(0.02, 0.035, 0.2, 8).rotateZ(-0.9), 0.21, 0.19, 0, blue)
  pot(new THREE.TorusGeometry(0.09, 0.018, 6, 14), -0.19, 0.16, 0, blue)
  for (const [dx, dz] of [[0.26, 0.16], [-0.24, 0.2], [0.05, 0.27]]) {
    pot(new THREE.CylinderGeometry(0.055, 0.045, 0.1, 12), dx, 0.05, dz, [0.85, 0.8, 0.7])
    pot(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 12), dx, 0.1, dz, [0.3, 0.12, 0.04])
  }
  ctx.glow.add(new THREE.ConeGeometry(0.03, 0.1, 6), at(x - 0.1, y + 0.9, z - 0.24), [5, 2.4, 0.7])
  ctx.paint.add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), at(x - 0.1, y + 0.77, z - 0.24), [0.85, 0.8, 0.7])
}
