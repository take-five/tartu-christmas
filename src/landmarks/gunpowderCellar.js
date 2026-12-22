import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { slope, stain, wound } from './classic.js'
import { axes, block, glazing, pierced, reveal, shifted } from './gothic.js'

const BRICK = rgb('#b4553a')
const PLANK = stain('#5c5651', 2.6)
const DARK = rgb('#1c1512')
const SNOW = rgb('#c9d2e0')
const [WEST, EAST] = [-226.2, -196.2]

export const ids = [30223514]

/** High brick front of the powder magazine, set into the side of the hill. */
export function build(ctx, site) {
  const near = !site.far
  const random = rng(site.id)
  const brick = ctx.brick ?? ctx.plaster
  const base = site.ground(-212, 96)
  const f = axes([0, 0], 0, base)
  // The front stands 1.5 m before the mapped line, because the ground model has a bank there.
  const front = -98
  const wall = f.north(front)
  const top = site.ground(-211, 103) - base - 0.2
  const m = -211.2
  const openings = [
    { s: m, w: 1.7, y: 0, h: 1.9, rise: 0.5, open: true },
    { s: m, w: 1.3, y: 4, h: 1.6, rise: 0.4 },
    { s: -218.6, w: 1.5, y: 3.6, h: 0.9, rise: 0.35 },
    { s: -203.6, w: 1.5, y: 3.6, h: 0.9, rise: 0.35 },
    { s: -203.2, w: 2, y: 0, h: 1.5, rise: 0.6 },
    { s: -216.6, w: 1.5, y: 0, h: 1.9, rise: 0.45 },
  ]
  pierced(brick, wall, [WEST, EAST], [-0.6, top], near ? openings : [], BRICK)
  for (const o of openings) {
    const [light, seed] = [0.55 + random() * 0.3, random()]
    if (near) reveal(brick, wall, o, 0.5, BRICK, { sill: true })
    glazing(ctx, shifted(wall, near ? -0.5 : 0.03), near ? o : { ...o, arc: 6 }, light, seed, { bars: o.y ? [1, 2] : [1, 1], colour: DARK, frame: near })
    if (near && o.open) for (const a of [-1, 1]) ctx.wood.box(wall, o.s + a * 1.35 - 0.45, o.s + a * 1.35 + 0.45, 0.05, 2.2, 0.02, 0.1, PLANK)
  }
  // The bank is lower than the front at both ends, and the vault behind the front shows there.
  const back = front - 4.5
  for (const [side, a, b] of [[f.west(WEST), back, front], [f.east(EAST), back, front], [f.south(back), WEST, EAST]]) pierced(brick, side, [a, b], [-0.6, top + 0.75], [], BRICK)
  ctx.plaster.box(wall, WEST - 0.1, EAST + 0.1, top, top + 0.25, -0.5, 0.22, PLANK)
  slope(ctx.snow, [wall.at(WEST, top + 0.3, 0.2), wall.at(EAST, top + 0.3, 0.2), wall.at(EAST, top + 0.75, -4.5), wall.at(WEST, top + 0.75, -4.5)], SNOW)
  if (near) for (let k = 0; k < 14; k++) {
    // Iron ends of the wall ties.
    const [s, y] = [-219 + (k % 7) * 2.6, k < 7 ? top - 2.2 : top - 4.6]
    ctx.metal.box(wall, s, s + 0.06, y, y + 0.7, 0, 0.07, DARK)
  }

  buttress(ctx, brick, f, [WEST, -220.8], front, 4.5, top - 1.2, near)
  buttress(ctx, brick, f, [-201.6, EAST], front, 4.5, top - 1.2, near)
  hatch(ctx, wall, m, near)
  shed(ctx, f, front, near)

  for (const [s, y] of [[m + 2, 3], [-205.4, 2.9]]) {
    const [x, h, z] = wall.at(s, y, 0.4)
    ctx.glow.add(new THREE.CylinderGeometry(0.13, 0.09, 0.36, 6), new THREE.Matrix4().makeTranslation(x, h, z), [6, 3.5, 1.4])
    if (near) ctx.metal.box(wall, s - 0.03, s + 0.03, y + 0.2, y + 0.27, 0, 0.42, DARK)
    ctx.field.add(...wall.at(s, y, 1), '#ffb35c', 13, 11)
  }
  ctx.field.add(...wall.at(-216.5, 2.2, 2.2), '#ffb35c', 8, 8)
  ctx.field.add(...wall.at(m, 1.2, 5.5), '#ff9d52', 9, 12)

  ctx.colliders.push({ ring: wound(f.ring(WEST, EAST, front - 0.6, front)) })
  for (const [a, b] of [[WEST, -220.8], [-201.6, EAST]]) ctx.colliders.push({ ring: wound(f.ring(a, b, front, front + 4.5)) })
}

/** Sloping support covered with dark planks. */
function buttress(ctx, brick, f, [a, b], front, out, high, near) {
  const back = [front, high]
  const foot = [front + out, -0.5]
  const n = near ? 9 : 1
  for (let k = 0; k < n; k++) {
    const gap = near ? 0.03 : 0
    const [p, q] = [a + ((b - a) * k) / n + gap, a + ((b - a) * (k + 1)) / n]
    slope(ctx.wood, [f.at(p, foot[0], foot[1]), f.at(q, foot[0], foot[1]), f.at(q, ...back), f.at(p, ...back)], PLANK)
  }
  slope(ctx.wood, [f.at(a, foot[0] - 0.05, foot[1]), f.at(b, foot[0] - 0.05, foot[1]), f.at(b, front, high - 0.08), f.at(a, front, high - 0.08)], DARK)
  for (const [s, sign] of [[a, -1], [b, 1]]) brick.poly([f.at(s, front, -0.6), f.at(s, foot[0], -0.6), f.at(s, front, high)], f.direction(sign, 0), BRICK)
}

/** Small gabled roof over the loading opening above the door. */
function hatch(ctx, wall, s, near) {
  const [y, rise, out] = [6.5, 1.2, 1.1]
  for (const a of [-1, 1]) {
    const p = (d, h, e) => wall.at(s + a * d, y + h, e)
    slope(ctx.roof, [p(1.6, 0, out), p(0, rise, out), p(0, rise, 0), p(1.6, 0, 0)], PLANK)
    slope(ctx.wood, [p(1.6, -0.09, out), p(0, rise - 0.09, out), p(0, rise - 0.09, 0), p(1.6, -0.09, 0)], PLANK, -1)
    ctx.wood.poly([p(1.65, -0.14, out + 0.01), p(0, rise - 0.12, out + 0.01), p(0, rise + 0.06, out + 0.01), p(1.65, 0.04, out + 0.01)], [wall.n[0], 0, wall.n[1]], PLANK)
    if (near) ctx.wood.box(wall, s + a * 1.2 - 0.06, s + a * 1.2 + 0.06, y - 0.8, y + 0.2, 0, 0.12, PLANK)
  }
  ctx.wood.box(wall, s - 1.3, s + 1.3, y - 0.08, y + 0.05, out - 0.15, out, PLANK, { back: true })
}

/** Open wooden shed along the left part of the wall. */
function shed(ctx, f, front, near) {
  const [a, b, out] = [-220.6, -213.4, 3]
  slope(ctx.roof, [f.at(a, front + out, 2.7), f.at(b, front + out, 2.7), f.at(b, front, 3.35), f.at(a, front, 3.35)], PLANK)
  slope(ctx.wood, [f.at(a, front + out, 2.62), f.at(b, front + out, 2.62), f.at(b, front, 3.27), f.at(a, front, 3.27)], PLANK, -1)
  ctx.wood.box(f.north(front + out), a, b, 2.5, 2.7, -0.12, 0.02, PLANK, { back: true })
  for (let k = 0; k < 4; k++) {
    const s = a + 0.1 + ((b - a - 0.2) * k) / 3
    block(ctx.wood, f, [s - 0.08, s + 0.08], [front + out - 0.18, front + out - 0.02], [-0.3, 2.6], PLANK)
    ctx.colliders.push({ x: s, z: -(front + out - 0.1), r: 0.14 })
  }
  if (near) for (let s = a + 0.2; s < b - 2; s += 0.22) ctx.wood.box(f.north(front + out), s, s + 0.14, 0.05, 0.95, -0.08, -0.04, PLANK, { back: true })
}
