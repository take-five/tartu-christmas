import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { WARM } from '../../light/Bulbs.js'
import { face } from '../parts/building.js'
import { BOARD, DARK, LIGHT, STEEL, WHITE, WOOD } from './looks.js'
import { name } from './letters.js'
import { FRAME, at, east, north, west } from './plan.js'
import { groundBelow, shopWindows } from './walls.js'

// The market before the main entrance is from the aerial photo and from photos of 2024.
const AISLE = [118, 125]
const STALLS = [[3.5, 14], [15.5, 19], [20.5, 24], [25.5, 29]]
const STALL = { deep: 6, high: 2.7, roof: 2.6 }
const YELLOW = rgb('#d9b23a')
const GREEN = rgb('#17352a')
const TREE = { s: 139.5, d: 9, high: 9 }

function box(c, s0, s1, d0, d1, high, colour) {
  const [low] = groundBelow(c, north(d1), s0, s1)
  c.ctx.plaster.box(FRAME, s0, s1, low - 0.4, low + high, d0, d1, colour, { back: true, bottom: false, topColour: SNOW })
  c.solid({ ring: [[s0, d0], [s0, d1], [s1, d1], [s1, d0]].map((p) => at(...p)) })
  return low
}

/** Stalls on both sides of the way to the doors. They have a lit counter below a yellow and white roof. */
function stalls(c) {
  const { ctx, near } = c
  for (const [side, rows] of [[-1, STALLS], [1, STALLS.slice(1)]]) for (const [d0, d1] of rows) {
    const front = side < 0 ? AISLE[0] - STALL.roof : AISLE[1] + STALL.roof
    const [s0, s1] = side < 0 ? [front - STALL.deep, front] : [front, front + STALL.deep - 1.5]
    const low = box(c, s0, s1, d0, d1, STALL.high, DARK)
    const wall = side < 0 ? east(front) : west(front)
    face(ctx.glow, wall, d0 + 0.3, d1 - 0.3, low + 1, low + 2.2, [0.8, 0.46, 0.17], 0.02)
    if (near) ctx.wood.box(wall, d0 + 0.2, d1 - 0.2, low + 0.8, low + 0.95, 0, 0.45, WOOD)
    const [y0, y1] = [low + STALL.high, low + 2.35]
    const strips = near ? Math.round(d1 - d0) : 1
    for (let k = 0; k < strips; k++) {
      const [a, b] = [d0 + ((d1 - d0) * k) / strips, d0 + ((d1 - d0) * (k + 1)) / strips]
      for (const way of [1, -1]) ctx.fabric.poly([wall.at(a, y0, 0), wall.at(b, y0, 0), wall.at(b, y1, STALL.roof), wall.at(a, y1, STALL.roof)], [0, way, 0], k % 2 ? WHITE : YELLOW)
    }
    ctx.bulbs.line([wall.at(d0, y1 - 0.05, STALL.roof), wall.at(d1, y1 - 0.05, STALL.roof)], 0.4, WARM, 0.04)
    c.light(side < 0 ? front + 1.5 : front - 1.5, (d0 + d1) / 2, 2.2, 16, 9, '#ffb866')
  }
}

function kiosks(c) {
  const { ctx } = c
  const fish = box(c, 103, 114.5, 30.5, 36, 3.4, DARK)
  name(c, north(36), 'LEOKI KALA', { s: 108.7, y: fish + 2.2, height: 0.7, colour: LIGHT.white, far: true })
  name(c, east(114.5), 'KALA', { s: 33.2, y: fish + 2.2, height: 0.6, colour: LIGHT.white })
  const meat = box(c, 127, 139.5, 30, 36.2, 3.5, WOOD)
  shopWindows(c, west(127), 30.6, 35.6, meat + 2.6, { d: 0.03, lit: 1 })
  shopWindows(c, north(36.2), 128, 138.5, meat + 2.5, { step: 12, d: 0.03, lit: 1 })
  ctx.glow.box(FRAME, 130, 137, meat + 2.6, meat + 3.4, 36.2, 36.35, BOARD.white)
  name(c, north(36.35), 'Lihapood', { s: 133.5, y: meat + 2.78, height: 0.5, colour: LIGHT.red })
  for (const [s, d] of [[108, 38.6], [133, 38.8], [124.6, 33]]) c.light(s, d, 2.6, 24, 12)
}

/** The tree is a guess: the photos of the square show no December. */
function tree(c) {
  const { ctx, near } = c
  const [x, z] = at(TREE.s, TREE.d)
  const y = c.ground(x, z)
  const cones = near ? [[2.7, 4.4, 1], [2, 3.8, 3.4], [1.3, 3.2, 5.8]] : [[2.5, 8, 1]]
  for (const [r, h, up] of cones) ctx.plaster.add(new THREE.ConeGeometry(r, h, near ? 12 : 6, 1, true), new THREE.Matrix4().makeTranslation(x, y + up + h / 2, z), GREEN)
  const turns = Array.from({ length: 110 }, (_, k) => {
    const [t, a] = [k / 109, k * 0.42]
    const r = 2.75 * (1 - t) + 0.12
    return [x + Math.cos(a) * r, y + 1.1 + t * 7.7, z + Math.sin(a) * r]
  })
  ctx.bulbs.line(turns, 0.32, WARM, 0.05, 0.3)
  ctx.glow.box(FRAME, TREE.s - 0.25, TREE.s + 0.25, y + 9, y + 9.5, TREE.d - 0.05, TREE.d + 0.05, [3, 2.2, 0.8], { back: true })
  ctx.field.add(x, y + 3, z, '#ffbd78', 34, 14)
  c.solid({ x, z, r: 2 })
}

/** Lamps on cables from stall to stall. */
function strings(c) {
  STALLS.slice(1).forEach(([d0, d1], i) => {
    const [a, b] = i % 2 ? [d1, d0] : [d0, d1]
    const y = (s, d) => c.ground(...at(s, d)) + 3.6
    const points = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8
      const [s, d] = [AISLE[0] - 2.6 + (AISLE[1] - AISLE[0] + 5.2) * t, a + (b - a) * t]
      return FRAME.at(s, y(s, d) - 0.8 * 4 * t * (1 - t), d)
    })
    c.ctx.bulbs.line(points, 0.42, WARM, 0.045)
  })
}

function flag(c) {
  const { ctx } = c
  const [x, z] = at(106, 3)
  const y = c.ground(x, z)
  ctx.metal.box(FRAME, 105.95, 106.05, y - 0.3, y + 9, 2.95, 3.05, STEEL, { back: true })
  ;[[0.02, 0.12, 0.45], [0.02, 0.02, 0.02], [0.75, 0.77, 0.8]].forEach((colour, k) => {
    for (const way of [1, -1]) ctx.fabric.poly([[106.05, 8.9 - k * 0.45], [108.2, 8.7 - k * 0.45], [108.2, 8.25 - k * 0.45], [106.05, 8.45 - k * 0.45]].map(([s, h]) => FRAME.at(s, y + h, 3)), [FRAME.n[0] * way, 0, FRAME.n[1] * way], colour)
  })
  c.solid({ x, z, r: 0.2 })
}

export function square(c) {
  stalls(c)
  kiosks(c)
  tree(c)
  strings(c)
  flag(c)
}
