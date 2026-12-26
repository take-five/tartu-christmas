import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { WARM } from '../../light/Bulbs.js'
import { rng } from '../../random.js'
import { lifted } from '../../tiles/lifted.js'
import { GARLANDS, place } from '../layout.js'
import { FOOT, beam, rod } from '../propFrame.js'
import { smallSpruce, spruceRope } from '../../geo/spruce.js'

const BLACK = rgb('#14161a')
const SNOW = rgb('#c9d2e0')
const POSTS = 8
const RING = 5.6
/** Radius and height of a bent rod of the dome, as a part of the radius of the pavilion. */
const BENT = [[0.95, RING], [1, 6.5], [0.95, 7.2], [0.78, 7.85], [0.52, 8.2], [0.28, 8.22], [0.12, 8.05]]
/** Trees and stumps on the wood chips: angle, distance from the middle, height. */
const TREES = [[0.2, 0.9, 1.9], [1.7, 1, 2.1], [3.1, 0.8, 1.6], [4.4, 1.1, 1.8], [5.4, 0.3, 2.3], [0.9, 1.7, 1.2]]
const STUMPS = [[2.3, 2.3], [2.7, 2.5], [3.5, 2.4], [5.1, 2.3], [5.9, 2.5]]

export function addGarlandPavilion(ctx, ground) {
  const { u, v, radius } = GARLANDS
  const [x, z] = place(u, v)
  const on = (a, r, y = 0) => [x + Math.sin(a) * r, y, z + Math.cos(a) * r]
  const post = (k) => ((k + 0.5) / POSTS) * Math.PI * 2
  const floor = Math.max(...Array.from({ length: POSTS }, (_, k) => { const [px, , pz] = on(post(k), radius); return ground(px, pz) }))
  const random = rng(41)
  lifted(ctx, floor, () => {
    const at = (y) => new THREE.Matrix4().makeTranslation(x, y, z)
    ctx.wood.add(new THREE.CylinderGeometry(radius + 0.1, radius + 0.1, 0.1 - FOOT, 32), at((0.1 + FOOT) / 2 - 0.02), rgb('#4a3423'))
    ctx.fabric.add(new THREE.CircleGeometry(radius - 0.02, 32).rotateX(-Math.PI / 2), at(0.09), rgb('#6e4c30'))
    floorCover(ctx, on, random)
    for (let k = 0; k < POSTS; k++) {
      const [a, next] = [post(k), post(k + 1)]
      beam(ctx.metal, on(a, radius, FOOT), on(a, radius, RING), 0.055, BLACK)
      beam(ctx.metal, on(a, radius, RING), on(next, radius, RING), 0.05, BLACK)
      // Braces from the posts to the ring.
      beam(ctx.metal, on(a, radius, RING - 1.3), on(a + 0.45, radius * 0.93, RING), 0.03, BLACK)
      beam(ctx.metal, on(a, radius, RING - 1.3), on(a - 0.45, radius * 0.93, RING), 0.03, BLACK)
      for (const side of [-0.02, 0.02]) ctx.bulbs.line([on(a + side, radius + 0.07, RING), on(a + side, radius + 0.07, 0.3)], 0.13, WARM, 0.02, 0.2)
    }
    dome(ctx, on, at)
    greenery(ctx, on, random)
    for (const [a, r, height] of TREES) { const [px, , pz] = on(a, r); smallSpruce(ctx, px, 0.05, pz, height, random) }
    for (const [a, r] of STUMPS) { const [px, , pz] = on(a, r); ctx.wood.add(new THREE.CylinderGeometry(0.19, 0.21, 0.42, 10), new THREE.Matrix4().makeTranslation(px, 0.3, pz), rgb('#7d5a38')); ctx.snow.add(new THREE.CylinderGeometry(0.16, 0.19, 0.05, 10), new THREE.Matrix4().makeTranslation(px, 0.535, pz), SNOW) }
    for (let k = 0; k < 6; k++) ctx.field.add(...on((k / 6) * Math.PI * 2, radius * 0.8, 3.1), '#ffb566', 6, 9)
  })
  for (let k = 0; k < POSTS; k++) { const [px, , pz] = on(post(k), radius); ctx.colliders.push({ x: px, z: pz, r: 0.14 }) }
  ctx.colliders.push({ x, z, r: 1.7 })
  for (const [a, r] of STUMPS) { const [px, , pz] = on(a, r); ctx.colliders.push({ x: px, z: pz, r: 0.24 }) }
}

const CHIPS = ['#8a6240', '#6f4c30', '#a27a52', '#5a3c26', '#94694a'].map(rgb)

/** Wood chips, and snow that falls through the open dome. It stays between the trees, and feet mix it with the chips near the posts. */
function floorCover(ctx, on, random) {
  const { radius } = GARLANDS
  const edge = (a) => radius * (0.68 + 0.06 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7) + 0.02 * Math.sin(a * 17) + 0.012 * Math.sin(a * 41 + 2))
  const [around, up] = ctx.plain ? [48, 3] : [120, 5]
  const snow = new THREE.PlaneGeometry(1, 1, around, up)
  const { position } = snow.attributes
  for (let k = 0; k <= up; k++) for (let i = 0; i <= around; i++) {
    const [a, share] = [((i % around) / around) * Math.PI * 2, k / up]
    const r = edge(a) * share
    position.setXYZ(k * (around + 1) + i, ...on(a, r, 0.088 + (1 - share ** 6) * (0.045 + 0.018 * Math.sin(a * 5 + r * 3) * share)))
  }
  snow.computeVertexNormals()
  ctx.snow.add(snow, new THREE.Matrix4(), SNOW)
  for (let i = 0; i < (ctx.plain ? 250 : 1700); i++) {
    const a = random() * Math.PI * 2
    // Some chips lie on the edge of the snow.
    const r = random.range(edge(a) - 0.16, radius - 0.05)
    const [x, , z] = on(a, r)
    const [turn, long, wide] = [random() * 6.3, random.range(0.025, 0.06), random.range(0.01, 0.022)]
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const [tilt, y] = [random.range(-0.008, 0.008), r < edge(a) ? 0.112 : 0.102]
    ctx.fabric.poly([[-long, -wide], [long, -wide], [long, wide], [-long, wide]].map(([p, q]) => [x + c * p - s * q, y + Math.sign(p) * tilt, z + s * p + c * q]), [0, 1, 0], random.pick(CHIPS))
  }
}

function dome(ctx, on, at) {
  const rods = ctx.plain ? 14 : 28
  for (let k = 0; k < rods; k++) {
    const a = (k / rods) * Math.PI * 2
    const points = BENT.map(([r, y]) => on(a, r * GARLANDS.radius, y))
    points.forEach((p, i) => i && rod(ctx.metal, points[i - 1], p, 0.016, BLACK))
    if (k % 2) ctx.bulbs.line(points, 0.35, WARM, 0.014, 0.2)
  }
  ctx.metal.add(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), at(8.06), BLACK)
  ctx.snow.add(new THREE.CylinderGeometry(0.4, 0.45, 0.06, 16), at(8.15), SNOW)
}

/** The green ring, the strands that hang from it, and the white balls below them. */
function greenery(ctx, on, random) {
  const { radius } = GARLANDS
  spruceRope(ctx, Array.from({ length: 41 }, (_, k) => on((k / 40) * Math.PI * 2, radius, RING + 0.06)), random, { r: 0.2, step: 0.012, size: 0.26, needles: 9 })
  const ball = new THREE.SphereGeometry(1, ...(ctx.plain ? [8, 6] : [16, 12]))
  const strands = 34
  for (let k = 0; k < strands; k++) {
    const a = (k / strands) * Math.PI * 2 + random.range(-0.05, 0.05)
    const r = radius * (k % 3 === 0 ? 0.6 : random.range(0.84, 0.95))
    const low = random.range(2.55, 3.3)
    spruceRope(ctx, [on(a, r, RING), on(a, r, low)], random, { r: 0.11, step: 0.03, size: 0.2, needles: 9 })
    // A knot of green ends the strand.
    spruceRope(ctx, [on(a, r, low + 0.12), on(a, r, low - 0.12)], random, { r: 0.2, step: 0.008, size: 0.18, needles: 9 })
    ctx.bulbs.line([on(a, r - 0.08, RING), on(a, r - 0.08, low + 0.3)], 0.3, WARM, 0.016, 0.25)
    if (k % 2) continue
    const [bx, , bz] = on(a + 0.09, r)
    const [size, y] = [random.range(0.09, 0.17), low - random.range(0.1, 0.4)]
    ctx.paint.add(ball, new THREE.Matrix4().makeScale(size, size, size).setPosition(bx, y, bz), rgb('#e3e5e4'))
    rod(ctx.metal, [bx, y, bz], [bx, RING, bz], 0.003, BLACK)
  }
}
