import * as THREE from 'three'
import { wallFrame } from '../../geo/MeshBuilder.js'
import { bar } from '../../landmarks/parts/span.js'
import { lanternHead } from '../lampPosts.js'
import { COLOURS } from './plan.js'
import { curve, strip } from './relief.js'

const { iron } = COLOURS
const [ARMS, REACH, ARM, TOP] = [5, 1.15, 3.72, 4.42]
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const post = (segments) => new THREE.LatheGeometry([[0.34, 0], [0.34, 0.1], [0.24, 0.2], [0.22, 0.95], [0.29, 1.05], [0.14, 1.14], [0.23, 1.32], [0.21, 1.5], [0.08, 1.95], [0.075, 3.5], [0.13, 3.62], [0.13, 3.8], [0.16, 3.95], [0.07, 4.2], [0.06, TOP]].map(([r, y]) => new THREE.Vector2(r, y)), segments)
const [POST, PLAIN_POST] = [post(12), post(5)]
/** Weaker than two lanterns, because the front has flood lights and the square must not become brighter. */
const [COLOUR, POWER, LIT] = ['#ffa64d', 28, 20]
const GLOW = [3.4, 1.9, 0.75]

/** An iron lamp with one lantern on its top and five on arms with scrolls. `turn` is the direction of the first arm. */
export function candelabra(ctx, { x, y, z, r, turn }, detail) {
  ctx.metal.add(detail ? POST : PLAIN_POST, at(x, y, z), iron)
  lanternHead(ctx, x, y + TOP, z, detail, GLOW)
  for (let k = 0; k < ARMS; k++) {
    const a = turn + (k / ARMS) * Math.PI * 2
    const way = [Math.cos(a), Math.sin(a)]
    const arm = wallFrame([x, z], way, [-way[1], way[0]], y)
    bar(ctx.metal, arm.at(0.1, ARM), arm.at(REACH, ARM), 0.022, iron)
    lanternHead(ctx, x + way[0] * REACH, y + ARM + 0.06, z + way[1] * REACH, detail, GLOW)
    if (!detail) continue
    bar(ctx.metal, arm.at(REACH, ARM - 0.12), arm.at(REACH, ARM + 0.07), 0.035, iron)
    // The other side is the same scroll in a frame that looks back.
    const back = { r: arm.r, n: arm.n.map((v) => -v), at: arm.at }
    for (const frame of [arm, back]) {
      strip(ctx.metal, frame, curve([0.98, ARM - 0.62], [0.9, 0.6], Math.PI / 2, Math.PI, 6), 0.035, 0, iron)
      strip(ctx.metal, frame, curve([0.42, ARM - 0.17], [0.13, 0.13], 0, Math.PI * 2, 8), 0.025, 0, iron)
    }
  }
  ctx.field.add(x, y + 4.1, z, COLOUR, POWER, LIT)
  ctx.colliders.push({ x, z, r })
}
