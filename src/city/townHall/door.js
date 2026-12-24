import { rgb } from '../../geo/MeshBuilder.js'
import { opening } from '../facade.js'
import { COLOURS, RED_TOP, STEPS } from './plan.js'
import { curve, plate, strip } from './relief.js'

const GREEN = rgb('#23694a')
const LEAF = rgb('#e9e4da')
const ARMS = rgb('#7f6a64')
const PLAQUE = rgb('#8a6156')
const ROSE = rgb('#a8405a')
const LANDING = STEPS.count * STEPS.rise
/** Half the width of the white wall around the door. */
export const PORTAL = 1.3
/** The leaves of the door and the glass above them, from the photo of April 2022 (Commons, "Tartu asv2022-04 img20"). */
const DOOR = { w: 1.55, y: LANDING + 0.12, h: 2.7, arch: 0.19, light: 0.52 }
const BACK = -0.2

/** The main door with its white wall. `cell` is the part of the red wall that it takes. */
export function mainDoor(ctx, wall, cell, s, random, detail) {
  const o = { ...DOOR, s, solid: LEAF }
  const [inner, top, crown] = [o.w / 2, o.y + o.h, o.y + o.h + o.arch]
  opening(ctx, wall, cell, o, COLOURS.red, 0.5, random)
  const front = 0.06
  const box = (s0, s1, y0, y1, d0, d1, colour) => ctx.plaster.box(wall, s + s0, s + s1, y0, y1, d0, d1, colour)
  box(-PORTAL, -inner, cell.y0, RED_TOP, 0, front, COLOURS.white)
  box(inner, PORTAL, cell.y0, RED_TOP, 0, front, COLOURS.white)
  const arc = curve([s, top], [inner, o.arch], 0, Math.PI, 8)
  plate(ctx.plaster, wall, [[s + inner, RED_TOP], ...arc, [s - inner, RED_TOP]], 0, front, COLOURS.white)
  // The coat of arms of the city, carved in granite.
  plate(ctx.plaster, wall, [[-0.29, RED_TOP], [0.29, RED_TOP], [0.29, crown + 0.2], [0.2, crown + 0.05], [0, crown - 0.03], [-0.2, crown + 0.05], [-0.29, crown + 0.2]].map(([ds, y]) => [s + ds, y]), front, front + 0.12, ARMS)
  box(-0.92, 0.92, LANDING - 0.02, o.y - 0.01, BACK, 0.3, COLOURS.granite)
  // The leaves are flat paint, because the opening shows wood.
  ctx.paint.box(wall, s - inner, s + inner, o.y, o.y + o.h - o.light, BACK, BACK + 0.02, LEAF)
  if (!detail) return leavesFromAfar(ctx, wall, s, o)

  const d = BACK + 0.02
  const on = (ds, y) => [s + ds, o.y + y]
  const part = (s0, s1, y0, y1, deep, colour) => ctx.paint.box(wall, s + s0, s + s1, o.y + y0, o.y + y1, BACK, deep, colour)
  const beam = o.h - o.light
  part(-inner, inner, beam - 0.14, beam, d + 0.1, LEAF)
  part(-0.035, 0.035, 0, beam + 0.6, d + 0.07, LEAF)
  for (const side of [-1, 1]) {
    const m = side * 0.39
    const pair = (a, b) => [m + a, m + b]
    part(...pair(-0.31, 0.31), 0.02, 0.76, d + 0.015, GREEN)
    part(...pair(-0.22, 0.22), 0.16, 0.68, d + 0.035, LEAF)
    // Green diamonds between the white bars of the lattice.
    for (let row = 0; row < 7; row++) for (let col = 0; col < 4 - (row % 2); col++) {
      const [cs, cy] = [m - 0.15 + col * 0.1 + (row % 2) * 0.05, 0.225 + row * 0.065]
      ctx.paint.poly([[-0.032, 0], [0, -0.045], [0.032, 0], [0, 0.045]].map(([a, b]) => wall.at(...on(cs + a, cy + b), d + 0.045)), [wall.n[0], 0, wall.n[1]], GREEN)
    }
    part(...pair(-0.34, 0.34), 0.78, 0.86, d + 0.07, LEAF)
    part(...pair(-0.23, 0.23), 0.95, 1.79, d + 0.015, GREEN)
    part(...pair(-0.23, 0.23), 1.8, 1.87, d + 0.015, ROSE)
    for (const [r, colour, lift] of [[0.155, LEAF, 0.03], [0.1, GREEN, 0.045], [0.065, LEAF, 0.06]]) {
      ctx.paint.poly(curve(on(m, 1.37), [r, r], 0, Math.PI * 2, 14).slice(1).map((p) => wall.at(...p, d + lift)), [wall.n[0], 0, wall.n[1]], colour)
    }
    for (const ds of [-0.11, 0.11]) strip(ctx.paint, wall, curve(on(m + ds, 1.77), [0.1, 0.13], Math.PI, Math.PI * 2, 5), 0.03, d + 0.03, LEAF)
    // Garlands of wood in front of the glass.
    for (const [ds, w, from, to] of [[0, 0.1, 0, Math.PI * 2], [-0.17, 0.12, Math.PI, Math.PI * 2], [0.17, 0.12, Math.PI, Math.PI * 2]]) {
      strip(ctx.paint, wall, curve(on(m + ds, beam + (ds ? 0.4 : 0.33)), [w, ds ? 0.3 : 0.2], from, to, 10), 0.035, d + 0.05, LEAF)
    }
    box(side * 2.03 - 0.3, side * 2.03 + 0.3, LANDING + 1.25, LANDING + 1.63, 0, 0.04, PLAQUE)
    handrail(ctx, wall, s, side)
  }
  ctx.metal.box(wall, s + 0.07, s + 0.11, o.y + 0.95, o.y + 1.17, d, d + 0.05, COLOURS.iron)
}

/** The colours of the leaves without their ornaments. */
function leavesFromAfar(ctx, wall, s, o) {
  for (const side of [-1, 1]) for (const [y0, y1] of [[0.1, 0.7], [0.95, 1.8]]) {
    ctx.paint.box(wall, s + side * 0.39 - 0.23, s + side * 0.39 + 0.23, o.y + y0, o.y + y1, BACK, BACK + 0.05, GREEN)
  }
}

/** An iron rail on the wall beside the steps. */
function handrail(ctx, wall, s, side) {
  const line = [[1.45, LANDING + 0.86], [2.15, LANDING + 0.84], [2.95, LANDING + 0.28]].map(([ds, y]) => [s + side * ds, y])
  for (const d of [0.1, 0.13]) strip(ctx.metal, wall, line, 0.05, d, COLOURS.iron)
  for (const [ls, y] of [line[0], line[2]]) ctx.metal.box(wall, ls - 0.02, ls + 0.02, y - 0.06, y, 0, 0.13, COLOURS.iron)
}
