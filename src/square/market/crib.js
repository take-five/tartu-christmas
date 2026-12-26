import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { lifted } from '../../tiles/lifted.js'
import { CRIB, CRIB_BOX } from '../layout.js'
import { beam, floorUnder, outline, propFrame } from '../propFrame.js'
import { placedAt } from './StandDetails.js'

const WHITE = rgb('#dcdfdf')
const SNOW = rgb('#c9d2e0')
const WOOD = rgb('#8d5c33')
const OAK = rgb('#b98450')
const [L, W] = [0.48, 0.38]
const [DESK, EAVE, TOP] = [0.82, 1.42, 1.88]

export function addCrib(ctx, ground) {
  const f = propFrame(CRIB.u, CRIB.v, ...CRIB.front)
  const floor = floorUnder(f, L, W, ground)
  ctx.stands?.push({ x: f.x, y: floor, z: f.z, simple: stable({ ...f, at: (s, y, d) => f.at(s, floor + y, d) }), pieces: [placedAt(f, floor, { name: 'crib', at: [0, DESK + 0.05, 0], turn: 0 })] })
  lifted(ctx, floor, () => {
    stand(ctx, f)
    box(ctx, f, DESK + 0.05, EAVE, TOP)
    // The frame of the pane.
    for (const y of [DESK + 0.07, EAVE - 0.02]) beam(ctx.paint, f.at(-L, y, W), f.at(L, y, W), 0.02, WHITE)
    ctx.field.add(...f.at(0.3, 1.5, 0.9), '#ffcf96', 3, 7)
    ctx.glow.add(new THREE.SphereGeometry(0.02, 6, 5), new THREE.Matrix4().makeTranslation(...f.at(0, EAVE - 0.12, -0.12)), [7, 4.1, 1.7])
  })
  const spare = propFrame(CRIB_BOX.u, CRIB_BOX.v, ...CRIB_BOX.front)
  lifted(ctx, floorUnder(spare, L, W, ground), () => box(ctx, spare, 0.02, 0.55, 1.02))
  ctx.colliders.push(outline(f, L, W), outline(spare, L, W))
}

function stand(ctx, f) {
  const bar = (a, b, k = 0.03) => beam(ctx.paint, f.at(...a), f.at(...b), k, WHITE)
  for (const s of [-L, L]) {
    for (const d of [-W, W]) bar([s, 0, d], [s, DESK, d])
    bar([s, 0.03, -W], [s, 0.03, W])
    bar([s, 0.05, -W], [s, DESK, W], 0.022)
  }
  for (const d of [-W, W]) {
    bar([-L, 0.03, d], [L, 0.03, d])
    bar([-L, 0.05, d], [0, DESK, d], 0.022)
    bar([L, 0.05, d], [0, DESK, d], 0.022)
  }
  ctx.wood.box(f, -L - 0.07, L + 0.07, DESK, DESK + 0.05, -W - 0.07, W + 0.07, OAK, { back: true })
  // The case stands on the board, and snow lies on the rim around it.
  for (const [s0, s1, d0, d1] of [[-L - 0.06, L + 0.06, W + 0.01, W + 0.06], [-L - 0.06, -L - 0.01, -W, W], [L + 0.01, L + 0.06, -W, W]]) ctx.snow.box(f, s0, s1, DESK + 0.05, DESK + 0.075, d0, d1, SNOW, { back: true })
}

/** A case with a white roof that falls to its glass front. */
function box(ctx, f, y, eave, top) {
  const { r, n } = f
  for (const s of [-L, L]) {
    for (const side of [1, -1]) {
      const q = s - 0.004 * Math.sign(s) * (side < 0)
      ctx.paint.poly([f.at(q, y, -W), f.at(q, y, W), f.at(q, eave, W), f.at(q, top, -0.05), f.at(q, top, -W)], [r[0] * Math.sign(s) * side, 0, r[1] * Math.sign(s) * side], WHITE)
    }
    beam(ctx.paint, f.at(s, y, W), f.at(s, eave, W), 0.022, WHITE)
  }
  ctx.paint.box(f, -L, L, y, top, -W, -W + 0.02, WHITE, { back: true })
  const fall = Math.hypot(top - eave, W + 0.05)
  const up = [(n[0] * (top - eave)) / fall, (W + 0.05) / fall, (n[1] * (top - eave)) / fall]
  ctx.paint.poly([f.at(-L - 0.03, eave, W + 0.03), f.at(L + 0.03, eave, W + 0.03), f.at(L + 0.03, top, -0.05), f.at(-L - 0.03, top, -0.05)], up, WHITE)
  ctx.paint.poly([f.at(-L, top, -W), f.at(L, top, -W), f.at(L, top, -0.05), f.at(-L, top, -0.05)], [0, 1, 0], WHITE)
  ctx.snow.poly([f.at(-L, top + 0.03, -W), f.at(L, top + 0.03, -W), f.at(L, top + 0.03, -0.05), f.at(-L, top + 0.03, -0.05)], [0, 1, 0], SNOW)
  // The front of the roof is steep, and snow stays on its upper part.
  const down = (q) => [top + (eave - top) * q + 0.02, -0.05 + (W + 0.08) * q + 0.015]
  ctx.snow.poly([f.at(-L, ...down(0.45)), f.at(L, ...down(0.45)), f.at(L, ...down(0)), f.at(-L, ...down(0))], up, SNOW)
  ctx.pane.poly([f.at(-L, y, W), f.at(L, y, W), f.at(L, eave, W), f.at(-L, eave, W)], [n[0], 0, n[1]], [1, 1, 1])
}

/** The simple form of the straw, a small stable and figures of a few centimetres. */
function stable(f) {
  const simple = new MeshBuilder({ surfaces: true })
  const y = DESK + 0.05
  const random = rng(61)
  simple.box(f, -L + 0.03, L - 0.03, y, y + 0.05, -W + 0.03, W - 0.04, rgb('#8f7440'), { back: true })
  for (const s of [-0.24, 0.12]) for (const d of [-0.24, 0]) simple.box(f, s - 0.012, s + 0.012, y, y + 0.26, d - 0.012, d + 0.012, WOOD, { back: true })
  for (const [s0, s1] of [[-0.3, -0.06], [0.18, -0.06]]) simple.poly([f.at(s0, y + 0.24, -0.28), f.at(s1, y + 0.38, -0.28), f.at(s1, y + 0.38, 0.04), f.at(s0, y + 0.24, 0.04)], [0, 1, 0], WOOD)
  const doll = new THREE.ConeGeometry(0.028, 0.12, 7).translate(0, 0.06, 0)
  const head = new THREE.SphereGeometry(0.016, 7, 5)
  ;['#2f4f8c', '#8a3a2a', '#b08a3a', '#3f6a48', '#7a5a3a', '#a3262a'].forEach((hex, i) => {
    const [x, h, z] = f.at(-0.2 + i * 0.1, y + 0.05, 0.08 + random.range(-0.06, 0.1))
    simple.add(doll, new THREE.Matrix4().makeTranslation(x, h, z), rgb(hex))
    simple.add(head, new THREE.Matrix4().makeTranslation(x, h + 0.13, z), rgb('#c99a78'))
  })
  return simple
}
