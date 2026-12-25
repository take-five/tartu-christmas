import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW } from '../city/building.js'
import { columnAt, face, footing, pane } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { railing } from './parts/railing.js'
import { BOXES, HIGH_47, HOUSE_43, HOUSE_45, HOUSE_47, LINK, OVER_47, Y } from './kolmVenda/plan.js'
import { timberFrame } from './kolmVenda/timber.js'
import { WHITE, balconyWall, piece, roof, underside, wallOf } from './kolmVenda/walls.js'
import { EAST_43, GROUND_LINK, GROUND_NORTH_47, GROUND_RIVER_47, GROUND_SOUTH_47, GROUND_YARD_45, HEADS_43, NORTH_43, NORTH_45, NORTH_47, PIKK_45, PIKK_47, PIKK_LINK, RIVER_43, RIVER_47, SOUTH_45, SOUTH_47, WHITE_47, YARD_43, YARD_45 } from './kolmVenda/windows.js'

// Kolm Venda, "Three Brothers", at Pikk 43, 45 and 47: three houses with flats from 2017 by Kauss Arhitektuur. A low part with
// shops joins 45 and 47. The outlines and the roofs are from the 3D building model and the laser scan. The rest was
// measured in the photos of the architect on kauss.voog.com, which were only looked at.
// Guesses: the windows of number 45 to the yard and near its north corner, those behind the timber frames, the lamps and the ground floor in the yard, which rooms are lit, and that offices are behind the shop windows.
const [N43, N45, N47] = [7147728, 7147729, 7146565]
export const ids = [N43, N45, N47]

const SIGN = rgb('#e8e6e0')
const IRON = rgb('#3a3c40')
const LAMP = [2.4, 1.5, 0.7]
/** Lamps beside the path through the yard. Their exact places are a guess. */
const PATH = [[691.6, -174.9], [698.6, -181.2], [704.6, -186.8], [711.4, -196.6]]

export function build(ctx, site) {
  const options = { far: site.far, random: rng(site.id), low: footing(site).low - 0.5, ground: site.ground }
  if (site.id === N43) number43(ctx, options)
  else if (site.id === N45) number45(ctx, options)
  else number47(ctx, options)
}

function number43(ctx, options) {
  const { far, low, ground } = options
  const [river, north, east, yard] = HOUSE_43.map((_, i) => wallOf(HOUSE_43, i))
  ctx.colliders.push({ ring: HOUSE_43 })
  const range = [low, 8.5]
  piece(ctx, river, range, RIVER_43, options)
  piece(ctx, north, range, NORTH_43, options)
  piece(ctx, east, range, EAST_43, options)
  piece(ctx, yard, range, YARD_43, options)
  roof(ctx, HOUSE_43, 8.2)
  const decks = [...HEADS_43.slice(0, 3).map((y) => y + 0.72), 8.5]
  timberFrame(ctx, yard, { x0: 0, x1: yard.length, bays: 5, foot: low, decks, open: [1, 3], screens: [0, 2, 4], far })
  timberFrame(ctx, river, { x0: 0, x1: river.length, bays: 3, foot: low, decks, open: [1], screens: [0, 2], far })
  for (const place of PATH) pathLamp(ctx, place, ground)
  wallLamp(ctx, north, 14.2)
}

function number45(ctx, options) {
  const { far, low, random } = options
  const [north, street, south, yard] = HOUSE_45.map((_, i) => wallOf(HOUSE_45, i))
  ctx.colliders.push({ ring: HOUSE_45 }, { ring: LINK })
  const top = Y.high + 0.3
  piece(ctx, street, [low, top], PIKK_45, { ...options, dark: true })
  piece(ctx, north, [low, Y.dark], [], { ...options, dark: true })
  piece(ctx, north, [Y.dark, top], NORTH_45, options)
  piece(ctx, south, [low, Y.dark], [], { ...options, dark: true })
  piece(ctx, south, [Y.dark, top], SOUTH_45, options)
  piece(ctx, yard, [low, Y.dark], GROUND_YARD_45, { ...options, dark: true })
  balconyWall(ctx, yard, [Y.dark, top], YARD_45, [2, 3, 4, 5], options)
  roof(ctx, HOUSE_45, Y.high)
  for (const shape of BOXES) glazedBox(ctx, shape, options)

  const [side, front, otherSide, inner] = LINK.map((_, i) => wallOf(LINK, i))
  piece(ctx, front, [low, Y.link + 0.8], PIKK_LINK, { ...options, dark: true })
  for (const wall of [side, otherSide]) piece(ctx, wall, [low, Y.link + 0.8], [], { ...options, dark: true })
  piece(ctx, inner, [low, Y.link + 0.8], GROUND_LINK, { ...options, dark: true })
  roof(ctx, LINK, Y.link, 0.8)
  lettering(ctx.paint, front, 'KOLM VENDA', { s: front.length - 4.2, y: -0.95, height: 0.32, width: 2.6, weight: 0.13, d: 0.05, depth: 0.04, colour: SIGN, sides: false })
  for (const t of [2.4, 11, 20]) shopLight(ctx, street, street.length - t)
  shopLight(ctx, front, front.length - 3)
  for (const [wall, x] of [[north, 5], [north, 13], [inner, 1.2], [inner, 5.2], [yard, 11.5], [yard, 25.6]]) wallLamp(ctx, wall, x)
}

/** The architect's photos at dusk show such lamps on the dark ground floor and along the paths of the yard. */
function wallLamp(ctx, wall, x) {
  const s = wall.length - x
  ctx.glow.box(wall, s - 0.09, s + 0.09, -2.3, -2.1, 0, 0.12, LAMP)
  ctx.field.add(...wall.at(s, -2.4, 0.5), '#ffb45e', 7, 5)
}

function pathLamp(ctx, [x, z], ground) {
  const y = ground(x, z)
  columnAt(ctx.metal, [x, y, z], y + 0.75, 0.08, IRON, 6)
  columnAt(ctx.glow, [x, y + 0.75, z], y + 0.95, 0.08, LAMP, 6)
  columnAt(ctx.metal, [x, y + 0.95, z], y + 1.02, 0.1, IRON, 6)
  ctx.field.add(x, y + 1, z, '#ffb45e', 8, 5)
  ctx.colliders.push({ x, z, r: 0.12 })
}

function shopLight(ctx, wall, s) {
  const [x, y, z] = wall.at(s, -3, 1.6)
  ctx.field.add(x, y, z, '#ffe6c0', 8, 5)
}

/** A white frame that stands out of the dark wall at an angle, with two storeys of glazed balconies. */
function glazedBox(ctx, { ring, y0, y1, floors }, { far, random }) {
  // One wall of the box lies in the dark front of the house, and nobody sees it.
  const front = [0, 1].map((i) => wallOf(ring, i)).toSorted((a, b) => b.length - a.length)[0]
  const side = [0, 1].map((i) => wallOf(ring, i)).toSorted((a, b) => a.length - b.length)[0]
  face(ctx.plaster, side, 0, side.length, y0, y1, WHITE)
  const [l, r, b, t] = [0.4, front.length - 0.4, y0 + 0.5, y1 - 0.5]
  for (const part of [[0, l, y0, y1], [r, front.length, y0, y1], [l, r, y0, b], [l, r, t, y1]]) face(ctx.plaster, front, ...part, WHITE)
  const h = (t - b) / floors
  for (let k = 0; k < floors; k++) {
    const y = b + k * h
    pane(ctx, front, l, r, y, y + h, random(), random() < 0.6 ? 0.45 : 0.03, -0.02)
    if (far) continue
    ctx.plaster.box(front, l, r, y - 0.12, y + 0.12, 0, 0.03, WHITE)
    ctx.metal.box(front, l, r, y + 1.05, y + 1.1, 0, 0.04, SIGN)
  }
  underside(ctx, ring, y0)
  ctx.snow.concave(ring.map(([x, z]) => [x, y1, z]), [0, 1, 0], SNOW)
  if (y1 < Y.high) railing(ctx, front, { s0: 0.1, s1: front.length - 0.1, d: -0.1, height: () => y1, posts: 2, post: 0.02, top: 1.05, rails: [[1.05, 0.04]], bars: 0.16, colour: IRON, far })
}

function number47(ctx, options) {
  const { far, low } = options
  const [north, street, south, river] = HOUSE_47.map((_, i) => wallOf(HOUSE_47, i))
  ctx.colliders.push({ ring: HOUSE_47 })
  const top = Y.high + 0.3
  const step = { north: 25, south: south.length - 21.5 }
  const dark = { ...options, dark: true }
  piece(ctx, street, [low, Y.white], PIKK_47, dark)
  for (const [wall, openings] of [[river, GROUND_RIVER_47], [north, GROUND_NORTH_47], [south, GROUND_SOUTH_47]]) piece(ctx, wall, [low, Y.dark], openings, dark)
  piece(ctx, river, [Y.dark, Y.low + 0.3], RIVER_47, options)
  balconyWall(ctx, north, [Y.dark, Y.low + 0.3], NORTH_47, [3, 4], options)
  balconyWall(ctx, north, [Y.low + 0.3, top], NORTH_47, [5], { ...options, x1: step.north })
  balconyWall(ctx, south, [Y.dark, Y.low + 0.3], SOUTH_47, [2, 3, 4], options)
  balconyWall(ctx, south, [Y.low + 0.3, top], SOUTH_47, [5], { ...options, x0: step.south })
  piece(ctx, wallOf(HIGH_47, 3), [Y.low, top], [], options)
  roof(ctx, HOUSE_47, Y.low)
  roof(ctx, HIGH_47, Y.high)

  const [front, side] = [wallOf(OVER_47, 0), wallOf(OVER_47, 1)]
  piece(ctx, front, [Y.white, top], WHITE_47, options)
  piece(ctx, side, [Y.white, top], [], options)
  underside(ctx, OVER_47, Y.white)
  ctx.snow.concave(OVER_47.map(([x, z]) => [x, top, z]), [0, 1, 0], SNOW)

  const decks = [Y.dark, 2.45, 5.7, Y.low + 0.3]
  timberFrame(ctx, north, { x0: 16.5, x1: north.length, bays: 4, foot: low, decks, open: [1], screens: [0, 2, 3], far })
  timberFrame(ctx, river, { x0: 0, x1: river.length, bays: 3, foot: Y.dark - 0.42, decks, screens: [0, 2], far })
  shopLight(ctx, street, street.length - 3.3)
  for (const [wall, x] of [[north, 14.6], [north, 18], [river, 4.6], [south, 14]]) wallLamp(ctx, wall, x)
}
