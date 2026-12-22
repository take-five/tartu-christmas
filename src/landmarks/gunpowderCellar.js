import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { slope, stain, wound } from './classic.js'
import { axes, block, glazing, infill, pierced, reveal, shifted } from './gothic.js'
import { yard } from './gunpowderYard.js'
import { lettering } from './parts/lettering.js'

const BRICK = rgb('#bd6c4a')
const PLANK = stain('#5c5651', 2.6)
const TIMBER = rgb('#2b2724')
const LIME = rgb('#b9b3a4')
const DARK = rgb('#1c1512')
const SNOW = rgb('#c9d2e0')
const LAMP = [3.4, 2, 0.8]
const [WEST, EAST] = [-226.2, -196.2]
const HIGH = [[WEST, -221.2], [-200.9, EAST]]

export const ids = [30223514]
/** The pergola in the yard is a building on the map. */
export const replaces = [30223842]

/**
 * High brick front of the powder magazine, set into the side of the hill. A person in the yard looks south
 * and has the east end on the left.
 */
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
  const door = { s: m, w: 1.6, y: 0, h: 1.8, rise: 0.5 }
  const niche = { s: m, w: 1.5, y: 3.9, h: 1.5, rise: 0.6 }
  const cellar = { s: -219.5, w: 1.7, y: 0, h: 1.4, rise: 0.5 }
  const windows = [{ s: -202.7, w: 1.4, y: 4.3, h: 0.9, rise: 0.35 }, { s: -219.5, w: 1.3, y: 4.3, h: 0.9, rise: 0.35 }]
  const openings = [door, niche, cellar, ...windows]
  pierced(brick, wall, [WEST, EAST], [-0.6, top], near ? openings : [], BRICK)
  for (const o of openings) {
    const [light, seed] = [0.45 + random() * 0.3, random()]
    const deep = o === niche ? 0.9 : 0.4
    if (near) reveal(o === niche ? ctx.plaster : brick, wall, o, deep, o === niche ? LIME : BRICK, { sill: true })
    const inner = shifted(wall, near ? -deep : 0.03)
    if (o === cellar) infill(ctx.wood, inner, near ? o : { ...o, arc: 6 }, TIMBER)
    else glazing(ctx, inner, near ? o : { ...o, arc: 6 }, light, seed, { bars: [1, 1], colour: DARK, frame: near })
  }
  if (near) shutters()
  // The bank is lower than the front at both ends, and the vault behind the front shows there.
  const back = front - 4.5
  for (const [side, a, b] of [[f.west(WEST), back, front], [f.east(EAST), back, front], [f.south(back), WEST, EAST]]) pierced(brick, side, [a, b], [-0.6, top + 0.75], [], BRICK)
  ctx.plaster.box(wall, WEST - 0.1, EAST + 0.1, top, top + 0.25, -0.5, 0.22, PLANK)
  slope(ctx.snow, [wall.at(WEST, top + 0.3, 0.2), wall.at(EAST, top + 0.3, 0.2), wall.at(EAST, top + 0.75, -4.5), wall.at(WEST, top + 0.75, -4.5)], SNOW)
  railing()
  if (near) for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
    // Iron ends of the wall ties.
    const [s, y] = [-219.6 + k * 2.15 + (row % 2) * 0.9, top - 2.7 - row * 2.1]
    ctx.metal.box(wall, s, s + 0.06, y, y + 0.85, 0, 0.07, DARK)
  }

  for (const ends of HIGH) buttress(ctx, brick, f, ends, front, 4.5, top - 1.2)
  hatch(ctx, wall, m, near)
  shed(ctx, f, front, near)
  // Small dark letters above the door, without any light of their own.
  if (near) lettering(ctx.metal, wall, 'PÜSSIROHUKELDER', { s: m, y: 2.62, height: 0.26, width: 3.7, weight: 0.13, d: 0.01, depth: 0.03, colour: DARK, sides: false })

  lantern(m + 0.9, 5.55, 1.1, 0.75)
  lantern(m - 2.4, 3, 0.5, 0.2)
  lantern(-205.6, 2.2, 2, 0.4)
  for (const s of [-216, -206]) ctx.field.add(...wall.at(s, 6.5, 5), '#ffb46a', 22, 14)
  ctx.field.add(...wall.at(m, 1.2, 5.5), '#ff9d52', 9, 12)
  yard(ctx, site)

  ctx.colliders.push({ ring: wound(f.ring(WEST, EAST, front - 0.6, front)) })
  for (const [a, b] of HIGH) ctx.colliders.push({ ring: wound(f.ring(a, b, front, front + 4.5)) })

  function lantern(s, y, d, rope) {
    const [x, h, z] = wall.at(s, y, d)
    ctx.glow.add(new THREE.CylinderGeometry(0.15, 0.1, 0.36, 4), new THREE.Matrix4().makeTranslation(x, h, z), LAMP)
    if (near) {
      ctx.metal.add(new THREE.ConeGeometry(0.21, 0.14, 4), new THREE.Matrix4().makeTranslation(x, h + 0.25, z), DARK)
      ctx.metal.box(wall, s - 0.02, s + 0.02, y + 0.3, y + 0.3 + rope, d - 0.02, d + 0.02, DARK, { back: true })
      if (d < 1) ctx.metal.box(wall, s - 0.03, s + 0.03, y + 0.3 + rope, y + 0.36 + rope, 0, d + 0.05, DARK)
    }
    ctx.field.add(...wall.at(s, y, d + 0.6), '#ffb35c', 13, 11)
  }

  /** Dark boards beside the left window and the doors. The right window is shut. */
  function shutters() {
    const leaf = (a, b, y0, y1, d = 0.02) => ctx.wood.box(wall, a, b, y0, y1, d, d + 0.07, TIMBER)
    leaf(m - 1.65, m - 0.85, 0.05, 2.1)
    const [left, right] = windows
    for (const a of [-1, 1]) leaf(left.s + a * 1.1 - 0.35, left.s + a * 1.1 + 0.35, left.y, left.y + 1.1)
    infill(ctx.wood, shifted(wall, -0.12), right, TIMBER)
    ctx.metal.box(wall, right.s - 0.02, right.s + 0.02, right.y, right.y + 1.2, -0.12, -0.08, LIME)
  }

  function railing() {
    const [y, d] = [top + 0.35, -0.9]
    for (const h of [0.45, 0.9]) ctx.metal.box(wall, WEST, EAST, y + h, y + h + 0.04, d, d + 0.04, DARK, { back: true })
    if (near) for (let s = WEST; s <= EAST; s += 0.6) ctx.metal.box(wall, s - 0.012, s + 0.012, y, y + 0.92, d, d + 0.025, DARK, { back: true })
  }
}

/** Sloping support covered with boards. Snow lies on them, and a dark strip stays free at the outer edge. */
function buttress(ctx, brick, f, [a, b], front, out, high) {
  const foot = [front + out, -0.5]
  const outer = a === WEST ? [a, a + 0.35] : [b - 0.35, b]
  const rest = a === WEST ? [a + 0.35, b] : [a, b - 0.35]
  const plane = (builder, [p, q], colour, lift) => slope(builder, [f.at(p, foot[0] + lift, foot[1]), f.at(q, foot[0] + lift, foot[1]), f.at(q, front + lift, high), f.at(p, front + lift, high)], colour)
  plane(ctx.wood, outer, TIMBER, 0)
  plane(ctx.snow, rest, SNOW, 0.06)
  for (const p of rest) slope(ctx.snow, [f.at(p, foot[0], foot[1]), f.at(p, foot[0] + 0.06, foot[1]), f.at(p, front + 0.06, high), f.at(p, front, high)], SNOW)
  for (const [s, sign] of [[a, -1], [b, 1]]) brick.poly([f.at(s, front, -0.6), f.at(s, foot[0], -0.6), f.at(s, front, high)], f.direction(sign, 0), BRICK)
}

/** Small gabled roof with snow over the loading opening above the door. */
function hatch(ctx, wall, s, near) {
  const [y, rise, out, half] = [6.5, 2.1, 1.3, 2]
  for (const a of [-1, 1]) {
    const p = (d, h, e) => wall.at(s + a * d, y + h, e)
    slope(ctx.snow, [p(half, 0.05, out), p(0, rise + 0.05, out), p(0, rise + 0.05, 0), p(half, 0.05, 0)], SNOW)
    slope(ctx.wood, [p(half, -0.09, out), p(0, rise - 0.09, out), p(0, rise - 0.09, 0), p(half, -0.09, 0)], TIMBER, -1)
    ctx.wood.poly([p(half + 0.05, -0.2, out + 0.01), p(0, rise - 0.2, out + 0.01), p(0, rise + 0.06, out + 0.01), p(half + 0.05, 0.04, out + 0.01)], [wall.n[0], 0, wall.n[1]], PLANK)
    if (near) ctx.wood.box(wall, s + a * 1.3 - 0.08, s + a * 1.3 + 0.08, y - 0.1, y + 0.1, 0, out, PLANK)
  }
  ctx.wood.box(wall, s - 1.6, s + 1.6, y + 0.1, y + 0.28, out - 0.2, out - 0.05, PLANK, { back: true })
  if (near) ctx.wood.box(wall, s - 0.08, s + 0.08, y + 0.28, y + rise - 0.3, out - 0.2, out - 0.05, PLANK, { back: true })
}

/** Open shed of dark timber along the left part of the wall. Its roof has snow, and a notice case hangs below it. */
function shed(ctx, f, front, near) {
  const [a, b, out] = [-209.8, -201, 4.2]
  const [low, high] = [2.55, 3.4]
  const plane = (builder, lift, colour, up) => slope(builder, [f.at(a, front + out, low + lift), f.at(b, front + out, low + lift), f.at(b, front, high + lift), f.at(a, front, high + lift)], colour, up)
  plane(ctx.snow, 0.18, SNOW)
  plane(ctx.wood, 0, TIMBER, -1)
  const edge = f.north(front + out)
  ctx.wood.box(edge, a, b, low - 0.18, low + 0.04, -0.14, 0.02, TIMBER, { back: true })
  ctx.snow.box(edge, a, b, low + 0.04, low + 0.18, -0.1, 0.03, SNOW)
  for (const [side, s] of [[f.west(a), 0], [f.east(b), 1]]) ctx.wood.poly([side.at(front, high - 0.05), side.at(front + out, low - 0.05), side.at(front + out, low + 0.18), side.at(front, high + 0.18)], f.direction(s ? 1 : -1, 0), TIMBER)
  for (const s of [a + 0.4, a + 3.2, a + 6, b - 0.3]) {
    block(ctx.wood, f, [s - 0.11, s + 0.11], [front + out - 0.3, front + out - 0.08], [-0.4, low], TIMBER)
    ctx.colliders.push({ x: s, z: -(front + out - 0.19), r: 0.16 })
    if (near) for (const way of [-1, 1]) for (const [d, sign] of [[-0.08, 1], [-0.3, -1]]) ctx.wood.poly([[s, low - 0.95], [s, low - 0.75], [s + way * 0.72, low - 0.1], [s + way * 0.9, low - 0.1]].map(([u, y]) => edge.at(u, y, d)), [edge.n[0] * sign, 0, edge.n[1] * sign], TIMBER)
  }
  // Notice case with plain sheets.
  const wall = f.north(front)
  ctx.wood.box(wall, a + 0.5, a + 1.7, 0.8, 2, 0, 0.12, PLANK)
  for (const [u, y] of [[0.62, 1.42], [1.14, 1.42], [0.62, 0.9], [1.14, 0.9]]) ctx.glow.poly([[a + u, y], [a + u + 0.42, y], [a + u + 0.42, y + 0.46], [a + u, y + 0.46]].map(([s, h]) => wall.at(s, h, 0.13)), [wall.n[0], 0, wall.n[1]], [0.3, 0.27, 0.2])
}
