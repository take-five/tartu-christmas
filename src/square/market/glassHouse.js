import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { WARM } from '../../light/Bulbs.js'
import { rng } from '../../random.js'
import { lifted } from '../../tiles/lifted.js'
import { GLASS_HOUSES, GLASS_ROOM, SPEAKER_HEIGHT } from '../layout.js'
import { FOOT, beam, floorUnder, outline, propFrame } from '../propFrame.js'
import { GREEN, YELLOW, deskSnow, wireChair } from './chairs.js'
import { goods } from './goods.js'
import { placedAt } from './StandDetails.js'
import { BALES, lampsOf, piecesOf } from './stands.js'
import { pottedSpruce, spruceRope } from '../../geo/spruce.js'

const WHITE = rgb('#d9dcdc')
const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const STRAW = rgb('#a8884a')
const BOARD = rgb('#a97b4c')
const RAIL = 2.1

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)

export function addGlassHouses(ctx, ground) {
  GLASS_HOUSES.forEach((house, i) => {
    const { f, L, W } = frameOf(house)
    const random = rng(100 + i)
    const floor = floorUnder(f, L, W, ground)
    lifted(ctx, floor, () => {
      // Warm air melts the snow at the high end, where the lamps hang.
      shell(ctx, house, { rail: RAIL, slats: true, snowTo: 0.25 })
      shop(ctx, house, random)
    })
    ctx.stands?.push(stand(house, floor, random))
    // The height of a vendor is above the ground, and the counter is on the floor of the house.
    const [x, , z] = f.at(-0.5, 0, -0.7)
    ctx.vendors.push({ position: [x, floor - ground(x, z), z], angle: f.angle })
    ctx.colliders.push(outline(f, L, W))
  })
  room(ctx, ground)
}

const frameOf = ({ u, v, front, length, width }) => ({ f: propFrame(u, v, ...front), L: length / 2, W: width / 2 })

/** The white frame, the panes and the roof. The roof is high at the end +s. */
function shell(ctx, house, { rail, slats, snowTo }) {
  const { f, L, W } = frameOf(house)
  const top = (s) => house.low + ((house.high - house.low) * (s + L)) / (2 * L)
  const bar = (a, b, k = 0.04) => beam(ctx.paint, f.at(...a), f.at(...b), k, WHITE)
  ctx.wood.box(f, -L, L, FOOT, 0.04, -W, W, rgb('#8d8f8c'), { back: true, topColour: STRAW })
  const bays = Math.max(2, Math.round(house.length / 1.1))
  for (const d of [-W, W]) {
    for (let k = 0; k <= bays; k++) {
      const s = -L + (k / bays) * 2 * L
      bar([s, 0, d], [s, top(s), d])
      if (d > 0) bar([s, top(s), -W], [s, top(s), W], 0.028)
    }
    for (const y of [0.08, rail]) bar([-L, y, d], [L, y, d], 0.035)
    bar([-L - 0.05, top(-L) + 0.03, d], [L + 0.05, top(L) + 0.03, d], 0.06)
  }
  for (const s of [-L, L]) for (const y of [0.08, rail]) bar([s, y, -W], [s, y, W], 0.035)
  if (slats) for (let d = -W + 0.36; d < W - 0.1; d += 0.36) bar([L, 0, d], [L, house.high, d], 0.022)

  const { r, n } = f
  const slope = Math.atan2(house.high - house.low, house.length)
  const up = [-r[0] * Math.sin(slope), Math.cos(slope), -r[1] * Math.sin(slope)]
  for (const d of [-W, W]) ctx.pane.poly([f.at(-L, 0, d), f.at(L, 0, d), f.at(L, house.high, d), f.at(-L, house.low, d)], [n[0] * Math.sign(d), 0, n[1] * Math.sign(d)], [1, 1, 1])
  for (const s of [-L, L]) ctx.pane.poly([f.at(s, 0, -W), f.at(s, 0, W), f.at(s, top(s), W), f.at(s, top(s), -W)], [r[0] * Math.sign(s), 0, r[1] * Math.sign(s)], [1, 1, 1])
  const roof = (builder, s0, s1, lift, colour) => builder.poly([[s0, -W], [s1, -W], [s1, W], [s0, W]].map(([s, d]) => f.at(s, top(s) + lift, d)), up, colour)
  roof(ctx.pane, -L, L, 0.05, [1, 1, 1])
  roof(ctx.snow, -L, L * snowTo, 0.12, SNOW)
}

/** The ends of the counter. It is in the low part of the house. */
const counterOf = (L) => ({ from: -L + 0.3, to: 0.55 })

/** What is drawn in two forms, see StandDetails.js: the goods, the straw, the shades of the lamps and the desk before the house. */
function stand(house, y, random) {
  const { f, L, W } = frameOf(house)
  const simple = new MeshBuilder({ surfaces: true })
  const raised = { ...f, at: (s, h, d) => f.at(s, y + h, d) }
  const counter = counterOf(L)
  const pieces = piecesOf(house, counter, random).map((piece) => placedAt(f, y, piece))
  goods(simple, raised, house.goods, { ...counter, back: -W + 0.24 }, random)
  simple.box(raised, -L + 0.03, L - 0.03, 0.03, 0.045, -W + 0.03, W - 0.03, rgb('#8a6d38'))
  for (const [s, d] of BALES.map(([ds, d]) => [L + ds, d < 0 ? -W - d : d])) simple.box(raised, s - 0.42, s + 0.42, 0.04, 0.46, d - 0.24, d + 0.24, STRAW, { back: true })
  for (const s of lampsOf(L)) simple.add(new THREE.ConeGeometry(0.2, 0.18, 12, 1, true), at(...raised.at(s, 2.05, 0.2)), rgb('#8a6236'))
  simple.box(raised, -L + 0.15, -L + 1.35, 0, 0.76, W + 0.41, W + 1.09, rgb('#dfe3e6'), { back: true })
  return { x: f.x, y, z: f.z, simple, pieces }
}

function shop(ctx, house, random) {
  const { f, L, W } = frameOf(house)
  // Boards close the counter at its front and at its ends.
  const { from, to } = counterOf(L)
  ctx.wood.box(f, from, to, 0, 0.9, 0.02, 0.08, BOARD, { back: true })
  for (const s of [from, to - 0.05]) ctx.wood.box(f, s, s + 0.05, 0, 0.9, -0.3, 0.02, BOARD, { back: true })
  ctx.wood.box(f, from, to, 0.9, 0.95, -0.35, 0.3, rgb('#d8d3c6'), { back: true })
  for (const y of [1.15, 1.55]) ctx.wood.box(f, from, to, y, y + 0.03, -W + 0.08, -W + 0.4, WHITE, { back: true })
  if (house.goods === 'coffee') ctx.steam.push(f.at(from + 0.6, 1.55, -0.1))
  if (house.goods === 'mugs') ctx.steam.push(f.at(to - 0.33, 1.35, -0.04))
  bulbCluster(ctx, f, L * 0.42, house.high - 1.15)
  for (const s of lampsOf(L)) ctx.glow.add(new THREE.SphereGeometry(0.055, 10, 8), at(...f.at(s, 1.95, 0.2)), [8, 4.6, 1.9])
  for (let d = -W + 0.15; d < W; d += 0.3) ctx.bulbs.line([f.at(L - 0.07, RAIL, d), f.at(L - 0.07, 0.6, d)], 0.16, WARM, 0.014, 0.2)
  for (const s of [-L * 0.4, L * 0.45]) ctx.field.add(...f.at(s, 1.95, 0.2), '#ffae5a', 9, 9)
  speaker(ctx, f, L + 0.16, W)
  const corner = f.at(L - 0.1, 0, W + 0.4)
  pottedSpruce(ctx, corner[0], 0, corner[2], 1.35, random)
  deskSnow(ctx, f, -L + 0.75, W + 0.75)
  const chair = (s, d, turn, hex) => { const [x, , z] = f.at(s, 0, d); wireChair(ctx, x, z, f.angle + turn, hex, true) }
  chair(-L + 0.55, W + 1.35, Math.PI, GREEN)
  chair(-L + 1.8, W + 0.75, -0.3, YELLOW)
  const seats = f.at(-L + 1, 0, W + 0.95)
  // The desk reaches out of the circle around the chairs. Nobody fits between it and the house.
  const desk = [[0.15, 0], [1.35, 0], [1.35, 1.09], [0.15, 1.09]].map(([s, d]) => { const [x, , z] = f.at(s - L, 0, W + d); return [x, z] })
  ctx.colliders.push({ x: corner[0], z: corner[2], r: 0.3 }, { x: seats[0], z: seats[2], r: 0.75 }, { ring: desk })
}

function bulbCluster(ctx, f, s, y) {
  for (const [ds, dy, dd] of [[0, 0, 0], [0.16, 0.12, 0.1], [-0.17, 0.06, 0.08], [0.05, -0.16, -0.12], [-0.08, -0.2, 0.1]]) {
    const [x, h, z] = f.at(s + ds, y + dy, dd)
    ctx.glow.add(new THREE.SphereGeometry(0.06, 10, 8), at(x, h, z), [7, 3.7, 1.2])
    ctx.metal.add(new THREE.CylinderGeometry(0.005, 0.005, 0.5, 3), at(x, h + 0.3, z), IRON)
  }
}

/** A small loudspeaker on a bracket, with its two round cones to the front. The music of the market comes from here, see src/sound/Music.js. */
function speaker(ctx, f, s, d) {
  const y = SPEAKER_HEIGHT
  ctx.metal.box(f, s - 0.14, s, y - 0.02, y + 0.02, d - 0.1, d - 0.06, IRON, { back: true })
  ctx.paint.box(f, s - 0.09, s + 0.09, y - 0.15, y + 0.15, d - 0.15, d, rgb('#d5d3cc'), { back: true })
  ctx.snow.box(f, s - 0.09, s + 0.09, y + 0.15, y + 0.18, d - 0.15, d, SNOW, { back: true })
  const forward = new THREE.Matrix4().makeRotationY(f.angle).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
  for (const [up, r] of [[-0.05, 0.07], [0.085, 0.035]]) ctx.metal.add(new THREE.CylinderGeometry(r, r, 0.012, 14), forward.clone().setPosition(...f.at(s, y + up, d + 0.004)), IRON)
}

/** The low room has a wooden table, wire chairs and a garland at its high edge. */
function room(ctx, ground) {
  const { f, L, W } = frameOf(GLASS_ROOM)
  lifted(ctx, floorUnder(f, L, W, ground), () => {
    shell(ctx, GLASS_ROOM, { rail: 1.2, snowTo: 1 })
    ctx.wood.box(f, -0.35, 0.35, 0.7, 0.76, -0.6, 0.6, rgb('#8a5a30'), { back: true })
    for (const s of [-0.28, 0.28]) for (const d of [-0.5, 0.5]) ctx.wood.box(f, s - 0.04, s + 0.04, 0.04, 0.7, d - 0.04, d + 0.04, rgb('#7a4d28'), { back: true })
    for (const [s, d, turn, hex] of [[-0.75, -0.4, Math.PI / 2, YELLOW], [-0.75, 0.4, Math.PI / 2, GREEN], [0.75, 0.3, -Math.PI / 2, GREEN]]) {
      const [x, , z] = f.at(s, 0, d)
      wireChair(ctx, x, z, f.angle + turn, hex)
    }
    const random = rng(33)
    spruceRope(ctx, [-1, -0.5, 0, 0.5, 1].map((k) => f.at(L + 0.08, GLASS_ROOM.high - 0.06 - 0.12 * Math.sin(k * 5) ** 2, k * W)), random)
    ctx.field.add(...f.at(0, 1.9, 0), '#ffb566', 5, 7)
    ctx.glow.add(new THREE.SphereGeometry(0.06, 10, 8), at(...f.at(0, 2.05, 0)), [7, 4.1, 1.8])
  })
  ctx.colliders.push(outline(f, L, W))
}
