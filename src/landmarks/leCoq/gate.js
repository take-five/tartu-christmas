import { SNOW } from '../../city/building.js'
import { shopSeed } from '../../city/facade/shopKinds.js'
import { flag } from '../../city/townHall/flags.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { OFFICE } from '../../city/facade/glass.js'
import { columnAt, face } from '../parts/building.js'
import { glass, leftToRight } from '../parts/frames.js'
import { SANS } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { blockLine, railing } from '../parts/railing.js'
import { disc } from '../parts/shapes.js'
import { script } from './logo.js'
import { DARK, LAMP, RED, brickBox, brickFace } from './parts.js'
import { FOOT, GATE_WALLS, GATE_Y as Y, OUT, spot } from './plan.js'

export const LETTERS = {
  ...SANS,
  '!': [0.1, [[0.05, 1], [0.05, 0.3]], [[0.05, 0.12], [0.05, 0]]],
  Q: [SANS.O[0], ...SANS.O.slice(1), [[0.38, 0.28], [0.68, -0.05]]],
}
const PALE = [0.95, 0.95, 0.9]
const STEEL = rgb('#a9adb0')
const STONE = rgb('#9b968a')
const FLAG = '#b3142c'
const NET = rgb('#767c80')
const GUARD = [8.5, 12]
/** Places of the three flags and of the fence with the gate, from the photos. */
const POLES = [[-872.9, -589.9], [-871.2, -592], [-869.7, -594.6]]
const FENCE = [[-878.8, -585], [-873, -595.5], [-866.5, -603]]

export function gateHouse(c) {
  const { ctx, near } = c
  const [w, side, back, west] = GATE_WALLS
  const L = w.length
  const metal = (s0, s1, y0, y1, d0, d1, colour = DARK, options = {}) => ctx.metal.box(w, s0, s1, y0, y1, d0, d1, colour, options)

  // Red brick above and beside the doors of the shop.
  brickFace(c, w, 0, 2.4, FOOT.gate, 20.88, RED)
  brickFace(c, w, 7.05, L, FOOT.gate, 20.88, RED)
  brickFace(c, w, 0, L, 20.88, Y.roof, RED)
  for (const wall of [side, back, west]) brickFace(c, wall, 0, wall.length, FOOT.gate, Y.roof, RED)
  for (const wall of GATE_WALLS) ctx.metal.box(wall, 0, wall.length, Y.roof - 0.1, Y.roof + 0.08, 0, 0.06, DARK, { topColour: SNOW })
  const [[ax, , az], [bx, , bz], [px, , pz], [qx, , qz]] = [w.at(0, 0), w.at(L, 0), back.at(0, 0), back.at(back.length, 0)]
  ctx.snow.poly([[ax, Y.roof, az], [bx, Y.roof, bz], [px, Y.roof, pz], [qx, Y.roof, qz]], [0, 1, 0], SNOW)
  // The wall that stands out on the left, up to the edge of the canopy.
  ctx.plaster.surface = 0
  brickBox(c, w, -0.93, 0, FOOT.gate, Y.roof + 0.25, OUT, RED, { back: true })
  metal(-0.98, 0.05, Y.roof + 0.25, Y.roof + 0.42, -0.05, OUT + 0.05, DARK, { back: true, topColour: SNOW })

  // Glass doors between two fixed panes.
  ctx.metal.box(w, 2.4, 7.05, FOOT.gate, Y.floor, 0, 0.05, STONE)
  const leaves = [2.42, 3.8, 4.77, 5.6, 7]
  leaves.slice(1).forEach((to, k) => glass(ctx, w, leaves[k] + 0.06, to - 0.06, Y.floor + 0.06, 20.7, shopSeed('gifts', 0.3, true), 0.9, 0.04))
  face(ctx.metal, w, 2.4, 7.05, 20.7, 20.88, DARK)
  if (near) {
    for (const s of leaves) metal(s - 0.07, s + 0.07, Y.floor, 20.72, 0.02, 0.1)
    metal(2.4, 7.05, Y.floor, Y.floor + 0.08, 0.02, 0.1)
    metal(4.69, 4.73, Y.floor + 0.2, 20.6, 0.14, 0.18, STEEL)
  }
  metal(0.92, 1.93, Y.floor + 0.3, 20.55, 0, 0.08, STEEL)
  if (near) {
    for (const [text, y, height] of [['A.LeCoq', 19.95, 0.15], ['TEHAS', 19.62, 0.06], ['MUUSEUM', 19.5, 0.06], ['POOD', 19.38, 0.06]]) {
      lettering(ctx.paint, w, text, { s: 1.42, y, height, d: 0.082, depth: 0.004, colour: DARK, font: { ...LETTERS, L: LETTERS.L, C: LETTERS.C, q: [0.5, ...LETTERS.d.slice(1).map((line) => line.map(([x, h]) => [x, h > 0.75 ? -0.3 : h]))] }, sides: false })
    }
  }

  // The canopy, and the room of the guards below its right end.
  const [G0, G1] = GUARD
  metal(0, G1 + 0.1, 20.88, Y.canopy, 0, OUT, DARK, { topColour: SNOW })
  metal(L, G1 + 0.1, 20.88, Y.canopy, -13, 0, DARK, { back: true, topColour: SNOW })
  for (const s of near ? [2.25, 2.4, 6.85, 7] : []) metal(s - 0.05, s + 0.05, Y.floor - 0.4, 20.88, OUT - 0.35, OUT - 0.2, DARK, { back: true })
  ctx.plaster.surface = 0
  ctx.plaster.box(w, G0, G1, FOOT.gate, 18.4, 0, OUT - 0.1, STONE)
  const front = { ...w, at: (s, y, d = 0) => w.at(s, y, d + OUT - 0.12) }
  const guards = OFFICE + 0.35
  glass(ctx, front, G0 + 0.05, 10.3, 18.4, 20.88, guards, 0.7)
  glass(ctx, front, 10.4, G1 - 0.05, 18.4, 20.88, guards, 0.7)
  const left = leftToRight(spot(G0, 0), spot(G0, OUT - 0.12))
  glass(ctx, left, 0, left.length, 18.4, 20.88, guards, 0.7)
  const right = leftToRight(spot(G1, OUT - 0.12), spot(G1, -13))
  glass(ctx, right, 0, 3.6, 18.4, 20.88, guards, 0.7)
  face(ctx.metal, right, 3.6, right.length, 18.4, 20.88, DARK)
  ctx.plaster.surface = 0
  face(ctx.plaster, right, OUT - 0.2, right.length, FOOT.gate, 18.4, STONE)
  const end = leftToRight(spot(G1, -13), spot(L, -13))
  face(ctx.metal, end, 0, end.length, FOOT.gate, 20.88, DARK)
  for (const s of near ? [G0, 10.35, G1 - 0.05] : []) ctx.metal.box(front, s - 0.06, s + 0.06, 18.4, 20.88, 0, 0.08, DARK)
  for (let y = 19.75; near && y < 20.85; y += 0.09) ctx.metal.box(front, 10.45, G1 - 0.12, y, y + 0.05, 0.02, 0.03, rgb('#39403f'))

  // Signs: the name stands on the canopy, and a greeting is on its edge.
  script(ctx.paint, w, { s: 3.12, y: 21.42, width: 3.55, d: 0.6, colour: PALE })
  for (const s of near ? [3.8, 5, 6.1] : []) metal(s - 0.02, s + 0.02, Y.canopy, 22.3, 0.54, 0.58)
  lettering(ctx.paint, w, 'TERE TULEMAST!', { s: 4.7, y: 20.95, height: 0.17, width: 3.7, weight: 0.11, d: OUT, depth: 0.02, colour: PALE, font: LETTERS, sides: false })
  metal(10.7, 11.8, 20.95, 21.14, OUT, OUT + 0.02, PALE)
  if (near) lettering(ctx.paint, w, 'Laulupeo pst 15', { s: 11.25, y: 20.99, height: 0.1, width: 0.95, d: OUT + 0.022, depth: 0.003, colour: DARK, sides: false })
  for (const s of [1.4, 4.7, 8]) {
    ctx.glow.box(w, s - 0.3, s + 0.3, 20.84, 20.88, 1.9, 2.1, LAMP)
    c.lamp(w, s, 2.6, 8, 7, 20.3)
  }

  // A bed with low plants, with a wall of brick around it.
  brickBox(c, { ...w, at: (s, y, d = 0) => w.at(s, y, d + 4.7) }, 9.3, 12.5, FOOT.gate, 18.75, 1.8, RED, { back: true })
  metal(9.22, 12.58, 18.75, 18.88, 4.62, 6.58, DARK, { back: true, topColour: SNOW })

  ctx.colliders.push(
    { ring: [spot(0, 0), spot(L, 0), spot(L, -26), spot(0, -26)] }, { ring: [spot(G0, OUT), spot(G1, OUT), spot(G1, -13), spot(G0, -13)] },
    { ring: [spot(-0.95, OUT), spot(0, OUT), spot(0, 0), spot(-0.95, 0)] }, { ring: [spot(9.2, 6.6), spot(12.6, 6.6), spot(12.6, 4.6), spot(9.2, 4.6)] },
  )
  for (const s of [2.32, 6.92]) { const [x, z] = spot(s, OUT - 0.28); ctx.colliders.push({ x, z, r: 0.15 }) }
}

/** The closed gate with its barrier, signs and flags. */
export function gate(c) {
  const { ctx, near, ground } = c
  FENCE.slice(1).forEach((to, k) => {
    const w = leftToRight(FENCE[k], to)
    const height = (s) => { const [x, , z] = w.at(s, 0); return ground(x, z) }
    railing(ctx, w, { s0: 0, s1: w.length, d: 0, height, posts: 2.6, post: 0.04, top: k ? 1.7 : 2.4, rails: k ? [[1.65, 0.04]] : [[0.25, 0.05], [2.35, 0.07]], bars: k ? 0.16 : 0.22, colour: NET, far: c.far })
    blockLine(ctx, w, 0, w.length, 0, 0.1)
  })
  const [x, z] = [-874, -588]
  const y = ground(x, z)
  const across = leftToRight([-875.4, -579.6], [x, z])
  const E = across.length
  const RAIL = rgb('#e4e4e0')
  const ALARM = rgb('#c22a22')
  ctx.metal.box(across, E - 0.2, E + 0.2, y - 0.2, y + 1.1, -0.2, 0.2, ALARM, { back: true, topColour: SNOW })
  for (let k = 0; k < 8; k++) ctx.metal.box(across, (k * (E - 0.2)) / 8, ((k + 1) * (E - 0.2)) / 8, y + 0.92, y + 1.02, 0.22, 0.28, k % 2 ? ALARM : RAIL, { back: true })
  blockLine(ctx, across, 0, E, 0.25, 0.1)

  // The speed limit and the stop sign on one post.
  const sign = { ...across, at: (s, h, d = 0) => across.at(s - 0.5, h, d + 0.6) }
  const foot = ground(-874.9, -579.1)
  columnAt(ctx.metal, sign.at(0, foot - 0.1, -0.04), foot + 2.6, 0.03, NET, 6)
  const round = (h, r, colour, d, parts = 20, from = 0) => disc(ctx.paint, sign, { s: 0, y: foot + h, r, d, colour, parts, from, to: from + 360 })
  round(2.25, 0.38, ALARM, 0, 8, 22.5)
  round(1.45, 0.36, ALARM, 0)
  round(1.45, 0.28, RAIL, 0.01)
  if (near) for (const [text, h, height, colour] of [['STOP', 2.15, 0.2, RAIL], ['10', 1.33, 0.26, DARK]]) lettering(ctx.paint, sign, text, { s: 0, y: foot + h, height, d: 0.015, depth: 0.005, colour, sides: false })

  for (const [u, v] of POLES) {
    const level = ground(u, v)
    columnAt(ctx.paint, [u, level - 0.2, v], level + 9.8, 0.05, RAIL, near ? 8 : 4)
    flag(ctx, (t) => [u + 0.05, level + 9.7 - t * 1.7, v], [-1.9, 1.6], [0.64, 0.77], [FLAG], near ? 8 : 3)
    ctx.colliders.push({ x: u, z: v, r: 0.12 })
  }
  c.lamp(across, 4, 1, 26, 13, y + 5)
}
