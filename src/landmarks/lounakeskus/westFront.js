import { SNOW } from '../../city/building.js'
import { face } from '../parts/building.js'
import { poster } from '../parts/shapes.js'
import { railing } from '../parts/railing.js'
import { BOARD, BROWN, CONCRETE, DARK, LAMP, LIGHT, STEEL } from './looks.js'
import { name } from './letters.js'
import { FRAME, WEST_DECK, at, north, west } from './plan.js'
import { groundBelow, panels, shopWindows, toGround } from './walls.js'

// Names from photos of August and November 2026: place along the wall, text, colour and height.
const NAMES = [[-6, 'CROPP', 'green', 1.1], [-15, 'RESERVED', 'white', 1], [-33, 'ecco', 'white', 1.1], [-40, 'sinsay', 'white', 1.1], [-49, 'PEPCO', 'blue', 1.1], [-58, 'H&M', 'red', 1.9], [-84, 'myfitness', 'white', 1.1]]
const BAYS = [[-28, -22], [-66, -61]]
const RAMP = { s0: -38, d0: -93.6, d1: -85, low: 33.6 }

/** The orange front above the car park deck. */
function orange(c) {
  const { ctx } = c
  const wall = west(0)
  const { top } = WEST_DECK
  toGround(c, wall, -96, 0, top, DARK)
  let from = -96
  for (const [a, b] of [...BAYS].reverse()) {
    panels(c, wall, from, a, top, 40.7)
    shopWindows({ ...c, ground: () => top }, wall, a, b, 40.7, { lit: 1, levels: [0.8, 1], floors: 2 })
    from = b
  }
  panels(c, wall, from, 0, top, 40.7)
  face(ctx.plaster, wall, -96, 0, 40.7, 42.7, DARK)
  for (const [d, text, colour, height] of NAMES) name(c, wall, text, { s: d, y: 41.7 - height / 2, height, colour: LIGHT[colour], far: height > 1 })
  poster(ctx, wall, { s0: -78, s1: -70, y0: 37.6, y1: 40.4, d: 0.02, depth: 0.12, picture: 'ball' })
}

/** Cars stand on the deck and below it. People stay below, because the ramp is closed by a barrier. */
function deck(c) {
  const { ctx, near } = c
  const { s0, s1, d0, d1, top, thick } = WEST_DECK
  ctx.plaster.box(FRAME, s0, s1, top - thick, top, d0, d1, CONCRETE, { back: true, topColour: SNOW })
  for (let d = d0 + 4; d < d1; d += 8.6) for (const s of [s0 + 0.4, -9]) {
    const [x, z] = at(s, d)
    ctx.plaster.box(FRAME, s - 0.2, s + 0.2, c.ground(x, z) - 0.4, top - thick, d - 0.2, d + 0.2, CONCRETE, { back: true })
    c.solid({ x, z, r: 0.35 })
  }
  const rails = { height: () => top, rails: [[0.35, 0.05], [0.7, 0.05], [1.1, 0.07]], colour: STEEL, far: !near }
  railing(ctx, west(0), { ...rails, s0: RAMP.d1, s1: d1, d: -s0 - 0.1 })
  railing(ctx, FRAME, { ...rails, s0, s1, d: d1 - 0.1 })
  for (let d = -7; d > d0; d -= 14) {
    const [a, b] = at(-3.4, d)
    ctx.field.add(a, top + 2.2, b, LAMP, 34, 12)
  }
  for (let d = -10; d > d0; d -= 16) {
    const [x, z] = at(-8.5, d)
    if (near) ctx.glow.box(FRAME, -9.2, -7.8, top - thick - 0.1, top - thick - 0.02, d - 0.1, d + 0.1, [2.6, 2.5, 2.2])
    ctx.field.add(x, c.ground(x, z) + 2.4, z, '#f2efe4', 20, 12)
  }

  // The solid ramp starts on the ground and ends level with the deck.
  const low = Math.min(...[RAMP.d0, RAMP.d1].map((d) => c.ground(...at(RAMP.s0, d))))
  const p = (s, y, d) => FRAME.at(s, y, d)
  ctx.snow.poly([p(RAMP.s0, low, RAMP.d0), p(s0, top, RAMP.d0), p(s0, top, RAMP.d1), p(RAMP.s0, low, RAMP.d1)], [0, 1, 0], SNOW)
  for (const [d, way] of [[RAMP.d0, -1], [RAMP.d1, 1]]) ctx.plaster.poly([p(RAMP.s0, low - 1, d), p(s0, low - 1, d), p(s0, top + 0.5, d), p(RAMP.s0, low + 0.5, d)], [FRAME.n[0] * way, 0, FRAME.n[1] * way], CONCRETE)
  for (const d of [RAMP.d0, RAMP.d1]) ctx.plaster.poly([p(RAMP.s0, low, d), p(RAMP.s0, low + 0.5, d), p(s0, top + 0.5, d), p(s0, top, d)], [FRAME.n[0] * (d === RAMP.d0 ? 1 : -1), 0, FRAME.n[1] * (d === RAMP.d0 ? 1 : -1)], CONCRETE)
  ctx.paint.box(west(RAMP.s0 - 0.3), RAMP.d0, RAMP.d1, low + 0.95, low + 1.05, 0, 0.08, [0.6, 0.05, 0.04], { back: true })
  ctx.metal.box(west(RAMP.s0 - 0.3), RAMP.d0 - 0.15, RAMP.d0 + 0.15, low - 0.4, low + 1.2, -0.1, 0.2, STEEL, { back: true })
  c.solid({ ring: [[RAMP.s0 - 0.4, RAMP.d0], [s0, RAMP.d0], [s0, RAMP.d1], [RAMP.s0 - 0.4, RAMP.d1]].map((q) => at(...q)) })
}

/** The glass corner of the food shop, with a red edge and two red boards on its roof. */
function rimi(c) {
  const { ctx } = c
  const [side, front] = [west(-26), north(-96)]
  for (const [wall, from, to] of [[side, -118, -96], [front, -26, 0]]) {
    shopWindows(c, wall, from, to, 43.6, { step: 13, floors: 3, lit: 0.9, levels: [0.7, 1], behind: ['grocery'] })
    face(ctx.plaster, wall, from, to, 43.6, 45.9, DARK)
  }
  face(ctx.plaster, side, -121, -118, 41, 45.9, DARK)
  face(ctx.plaster, front, 0, 111, 42.4, 45.9, DARK)
  ctx.glow.box(FRAME, -27.6, -15, 45.4, 45.9, -96, -95.2, [0.5, 0.02, 0.035])
  ctx.glow.box(FRAME, -27.6, -26, 45.4, 45.9, -109.5, -96, [0.5, 0.02, 0.035])
  for (const [wall, s] of [[west(-25), -103], [north(-97), -20]]) {
    ctx.glow.box(wall, s - 3.6, s + 3.6, 46.1, 48.4, -0.4, 0, BOARD.red, { back: true })
    name(c, wall, 'Rimi', { s, y: 46.95, height: 1.1, weight: 0.24, colour: LIGHT.white, far: true })
    name(c, wall, 'HYPER', { s, y: 46.3, height: 0.42, colour: LIGHT.white })
  }
  name(c, side, 'Lõunakeskus', { s: -106, y: 44.2, height: 1.1, weight: 0.2, colour: LIGHT.yellow, far: true })
  name(c, front, 'APOLLO', { s: -21, y: 44.3, height: 0.7, colour: LIGHT.red })
  name(c, front, 'apotheka', { s: -13, y: 44.3, height: 0.7, colour: LIGHT.green })
  name(c, front, 'myfitness', { s: -5, y: 44.3, height: 0.7, colour: LIGHT.white })
}

function euronics(c) {
  const { ctx } = c
  const [front, side] = [north(-118), west(-92)]
  shopWindows(c, front, -92, -26, 39.7, { floors: 2, bay: 2.2 })
  face(ctx.plaster, front, -92, -26, 39.7, 41.6, DARK)
  shopWindows(c, side, -136, -118, 39.7, { floors: 2, bay: 2.2 })
  toGround(c, side, -152, -136, 39.7, BROWN)
  face(ctx.plaster, side, -152, -118, 39.7, 41.6, DARK)
  name(c, north(-118.6), 'euronics', { s: -58, y: 42, height: 2.2, weight: 0.22, colour: LIGHT.blue, back: true, far: true })
  name(c, front, 'KLICK', { s: -36, y: 40.2, height: 0.9, colour: LIGHT.white })
  name(c, front, 'kliimakaubamaja.ee', { s: -74, y: 40.35, height: 0.6, colour: LIGHT.white })
  ctx.glow.box(FRAME, -92.4, -85, 38.6, 42.4, -118.6, -117.7, BOARD.blue, { back: true })
  name(c, north(-117.7), 'JYSK', { s: -88.7, y: 39.7, height: 1.6, width: 5.6, weight: 0.2, colour: LIGHT.white, far: true })
  name(c, side, 'JYSK', { s: -127, y: 40.1, height: 1.1, weight: 0.2, colour: LIGHT.white })
}

/** Black and yellow stripes along the plain walls at the back. */
function rear(c) {
  const wall = west(-74.6)
  face(c.ctx.plaster, wall, -208, -152, 38.4, 39.6, DARK, 0.02)
  if (c.near) for (let d = -207; d < -154; d += 2.4) c.ctx.paint.poly([[d, 38.5], [d + 0.9, 38.5], [d + 1.6, 39.5], [d + 0.7, 39.5]].map(([s, y]) => wall.at(s, y, 0.04)), [wall.n[0], 0, wall.n[1]], [0.75, 0.5, 0.03])
  for (const [s, d] of [[-77, -165], [-77, -190], [30, -206], [72, -216], [105, -206], [-40, -211]]) c.light(s, d, 4, 26, 16)
}

export function westSide(c) {
  orange(c)
  deck(c)
  rimi(c)
  euronics(c)
  rear(c)
  for (const [s, d] of [[-28.5, -102], [-23, -94], [-38, -114], [-52, -114.6], [-66, -114.6], [-81, -114.6], [-95, -127]]) c.light(s, d, 3.4, 30, 13, '#f2efe4')
  const [low] = groundBelow(c, west(0), -96, 0)
  return low
}
