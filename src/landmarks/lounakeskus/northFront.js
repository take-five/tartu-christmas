import { face } from '../parts/building.js'
import { poster } from '../parts/shapes.js'
import { SNOW } from '../../city/building.js'
import { COOL, DARK, LIGHT, PALE, STEEL } from './looks.js'
import { name } from './letters.js'
import { FRAME, OVERHANG, PORTALS, SCREEN, east, north } from './plan.js'
import { groundBelow, panels, shopWindows, toGround } from './walls.js'

// Places and colours of the names are from photos of 8 May 2024. Letters are our own drawing.
const FASCIA = [
  [240, 'shu', 'yellow', 0.8], [231, 'KALEV', 'yellow', 0.6], [222, 'ILU', 'white', 0.75], [211.5, 'GOLDTIME', 'yellow', 0.55], [197, 'APRANGA', 'white', 0.9], [187, 'MUSTANG', 'white', 0.55],
  [179.5, 'HANSMARK', 'white', 0.5], [174, 'Telia', 'white', 0.6], [169.3, 'elisa', 'white', 0.7], [164.4, 'TAVID', 'yellow', 0.5], [159, 'PRO OPTIKA', 'white', 0.45], [152.7, 'SPORTLAND', 'red', 0.55],
  [146.4, 'PERE OPTIKA', 'white', 0.42], [142, 'KLICK', 'white', 0.55], [138, 'JACK & JONES', 'white', 0.36], [134.3, 'PEPCO', 'white', 0.55],
]
/** What the shops with these names sell. The others sell telephones or change money, and show gifts. */
const KIND_OF = { shu: 'bags', KALEV: 'bakery', ILU: 'beauty', APRANGA: 'clothes', MUSTANG: 'clothes', HANSMARK: 'clothes', 'PRO OPTIKA': 'optics', SPORTLAND: 'clothes', 'PERE OPTIKA': 'optics', 'JACK & JONES': 'clothes', PEPCO: 'clothes' }
const BAND = [[89.5, 'JUKU', 'yellow', 0.9], [82.5, 'MUSTANG', 'white', 0.7], [75, 'my sushi', 'white', 0.7], [66, 'APOLLO', 'orange', 0.9], [56.5, 'Denim Dream', 'white', 0.7], [47, 'rademar', 'white', 0.8]]

/** The white frame with the red welcome in front of the glass doors. */
function portal(c, { s0, s1, edge, wall, pillars }) {
  const { ctx } = c
  const glass = north(wall)
  const [low] = groundBelow(c, north(edge), s0, s1)
  ctx.plaster.box(FRAME, s0, s1, 42.05, 42.9, wall, edge, PALE, { back: true, topColour: SNOW })
  for (const s of [s0, s1 - 0.85, ...pillars]) ctx.plaster.box(FRAME, s, s + 0.85, low - 0.4, pillars.includes(s) ? 40.7 : 42.05, edge - 0.85, edge, PALE, { back: true })
  for (const s of [s0, s1 - 0.85]) ctx.plaster.box(FRAME, s, s + 0.85, low - 0.4, 42.05, wall - 0.2, edge - 0.85, PALE)
  ctx.plaster.box(FRAME, s0 + 0.85, s1 - 0.85, 40.7, 42.05, wall, edge + 0.05, DARK)
  name(c, north(edge + 0.05), 'TERE TULEMAST!', { s: (s0 + s1) / 2, y: 40.95, height: 0.85, width: 9.4, colour: LIGHT.red, far: true })
  shopWindows(c, glass, s0 + 0.85, s1 - 0.85, 40.7, { step: 20, lit: 1, levels: [0.85, 1], floors: 2, bay: 1.6, colour: PALE })
  for (const s of pillars) {
    const [x, , z] = FRAME.at(s + 0.42, 0, edge - 0.42)
    c.solid({ x, z, r: 0.5 })
  }
  for (const s of [s0 + 4, s1 - 4]) c.light(s, wall + 2.6, 4.2, 40, 13, COOL)
}

function screen({ ctx }) {
  const { s0, s1, d0, d1, y0, y1 } = SCREEN
  ctx.metal.box(FRAME, s0, s1, y0, y1, d0 - 0.2, d1, DARK, { back: true })
  poster(ctx, north(d1), { s0: s0 + 1.1, s1: s1 - 1.1, y0: 39.9, y1: 43.9, d: 0.01, depth: 0.08 })
}

/** Orange wing and black shop fronts between the west corner and the main entrance. */
function shops(c) {
  const { ctx } = c
  const [wing, wall] = [north(0), north(-3.9)]
  toGround(c, wing, 0, 18, 34.4, DARK)
  panels(c, wing, 4, 18, 34.4, 41.2, 0.2)
  face(ctx.plaster, wing, 0, 18, 41.2, 42.7, DARK)
  shopWindows(c, wing, 0.3, 4, 41.2, { d: 0.05, floors: 3, bay: 1.2, lit: 1 })
  face(ctx.plaster, wing, 0, 0.3, 34.4, 41.2, DARK)
  name(c, wing, 'TERRANOVA', { s: 2.2, y: 41.6, height: 0.42, colour: LIGHT.white })
  name(c, wing, 'APRANGA', { s: 11, y: 38.9, height: 1.25, colour: LIGHT.white, far: true })
  name(c, wing, 'myfitness', { s: 14, y: 37.3, height: 0.8, colour: LIGHT.white })
  name(c, wing, 'GUESS', { s: 7.3, y: 37.3, height: 0.7, colour: LIGHT.white })
  name(c, wing, 'KARUPOEG PUHH', { s: 11, y: 35.9, height: 0.6, colour: LIGHT.yellow })
  toGround(c, east(18), -3.9, 0, 42.7, DARK)

  face(ctx.plaster, wall, 18, 111, 40.6, 42.7, DARK)
  panels(c, wall, 18, 94, 37.3, 40.6, 0.3)
  // The names above give the kinds: second-hand clothes, sports and jeans, a restaurant, books, and toys.
  for (const [from, to, kind] of [[18, 61, 'clothes'], [61, 70.5, 'books'], [70.5, 79, 'restaurant'], [79, 86, 'clothes'], [86, 94, 'gifts']]) shopWindows(c, wall, from, to, 37.3, { behind: [kind] })
  for (const [s, text, colour, height] of BAND) name(c, wall, text, { s, y: 41.2, height, colour: LIGHT[colour], far: height > 0.8 })
  // The second-hand shop has a white roof of its own above its door.
  ctx.plaster.box(FRAME, 22, 40, 37, 37.8, -3.9, -1.9, PALE, { topColour: SNOW })
  name(c, north(-1.9), 'TAASKASUTUSPOOD', { s: 31, y: 37.15, height: 0.5, colour: LIGHT.green })

  toGround(c, wall, 94, 111, 40.6, DARK)
  ctx.plaster.box(FRAME, 111, 113.2, 34.8, 42.7, -5.4, -3.9, DARK, { topColour: SNOW })
  name(c, wall, 'iDeal', { s: 110.7, y: 41.4, height: 0.75, colour: LIGHT.white })
  name(c, wall, 'H&M', { s: 107.6, y: 38.7, height: 1.9, colour: LIGHT.red, lean: 0.2, far: true })
  name(c, wall, 'BURGER KING', { s: 108.2, y: 37.4, height: 0.5, colour: LIGHT.white })
}

/** The low halls east of the main entrance, with one roof edge in front of the glass. */
function lowFront(c) {
  const { ctx } = c
  const { s0, s1, wall, edge, under, top } = OVERHANG
  // Each shop reaches halfway to the names beside its own.
  FASCIA.forEach(([s, text], k) => {
    const [a, b] = [FASCIA[k + 1] ? (s + FASCIA[k + 1][0]) / 2 : s0, k ? (s + FASCIA[k - 1][0]) / 2 : s1]
    if (Math.min(b, s1) - Math.max(a, s0) > 0.5) shopWindows(c, north(wall), Math.max(a, s0), Math.min(b, s1), under, { step: 20, behind: [KIND_OF[text] ?? 'gifts'] })
  })
  ctx.plaster.box(FRAME, s0, s1, under, top, wall, edge, DARK, { topColour: SNOW })
  for (const [s, text, colour, height] of FASCIA) name(c, north(edge), text, { s, y: 40.7 - height / 2, height, colour: LIGHT[colour], far: height > 0.7 })
}

/** Letters that stand on the roof, on a steel frame. */
function roofLetters(c) {
  const { ctx, near } = c
  const frame = (s0, s1, d, y0, y1, step) => {
    for (const y of near ? [y0 + 0.25, y1 - 0.1] : []) ctx.metal.box(FRAME, s0, s1, y, y + 0.12, d - 0.2, d - 0.1, STEEL, { back: true })
    for (let s = s0; near && s <= s1 + 0.01; s += step) ctx.metal.box(FRAME, s - 0.06, s + 0.06, y0 - 0.4, y1, d - 0.32, d - 0.2, STEEL, { back: true })
  }
  frame(150.7, 182.3, -11, 41.9, 46.8, 3.16)
  name(c, north(-11), 'Lõunakeskus', { s: 166.5, y: 42.7, height: 3.2, width: 30, weight: 0.17, colour: LIGHT.yellow, sides: near, back: true, far: true, depth: 0.2 })
  frame(125.7, 137.7, -18, 42.9, 45.6, 3)
  name(c, north(-18), 'APOLLO', { s: 131.7, y: 43.9, height: 1.5, width: 11, weight: 0.2, colour: LIGHT.red, sides: near, back: true, far: true })
  name(c, north(-18), 'KINO-CINEMA', { s: 131.7, y: 43, height: 0.55, colour: LIGHT.white })
}

/** Dark wall with the food shop, and the tall board at the east corner. */
function eastCorner(c) {
  const { ctx } = c
  name(c, north(-19), 'coop', { s: 278.5, y: 42, height: 2.1, weight: 0.24, colour: LIGHT.cyan, far: true })
  name(c, north(-19), 'Maksimarket', { s: 269.5, y: 42.1, height: 1.1, colour: LIGHT.white })
  ctx.plaster.box(FRAME, 285.5, 294.8, 37.6, 48.4, -31, -18.6, DARK, { back: true, topColour: SNOW })
  const [front, side] = [north(-18.6), east(294.8)]
  name(c, front, 'H&M', { s: 290, y: 45, height: 2.6, lean: 0.2, colour: LIGHT.red, far: true })
  name(c, front, 'TAKKO', { s: 290, y: 41.2, height: 1.2, colour: LIGHT.yellow })
  name(c, side, 'H&M', { s: -24.8, y: 45, height: 2.6, lean: 0.2, colour: LIGHT.red, far: true })
  name(c, side, 'Rimi', { s: -24.8, y: 42.6, height: 1.5, colour: LIGHT.white })
  name(c, side, 'Drinks', { s: -24.8, y: 40.4, height: 1.2, colour: LIGHT.orange })
  name(c, side, 'JYSK', { s: -24.8, y: 38.3, height: 1.2, colour: LIGHT.white })
}

/** Row of light on the ground in front of the shops. */
function shine(c) {
  for (let s = 25; s < 94; s += 11) c.light(s, -0.2, 4.6, 42, 14)
  for (const s of [4, 13]) c.light(s, 3.6, 4.6, 42, 14)
  c.light(99, 0.5, 4.5, 26, 13, '#c8d4ff')
  for (let s = 138; s < 246; s += 10) c.light(s, -6.8, 3, 24, 12)
  for (const s of [270, 284]) c.light(s, -16, 3.4, 26, 13)
}

export function northWest(c) {
  shops(c)
  screen(c)
}
export function northEast(c) {
  PORTALS.forEach((p) => portal(c, p))
  // The frame of the second entrance is wider than the block behind it.
  lowFront(c)
  roofLetters(c)
  eastCorner(c)
}
export const lightsWest = (c) => shine({ ...c, light: (s, ...rest) => s < 111 && c.light(s, ...rest) })
export const lightsEast = (c) => shine({ ...c, light: (s, ...rest) => s > 111 && c.light(s, ...rest) })
