import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { coach } from './busStation/coach.js'
import { face, flat, flatRoof, footing } from './parts/building.js'
import { fromLeft } from './parts/frames.js'
import { lettering } from './parts/lettering.js'
import { ribbon } from './parts/ribbon.js'
import { disc, paving, poster } from './parts/shapes.js'
import { STREET } from './parts/streetFont.js'
import { fairyLights } from './tasku/fairyLights.js'

// Tartu bus station: a low hall with canopies on both long sides, and a higher glass part beside Tasku with three ways
// through it. Fronts and signs on Soola street are from street photos of 2021 and 2022, heights from the survey data.
// Few photos show the side of the platforms, so its walls are a guess. The bays are from the map.
export const ids = [30241717, 104797993]

/** The outline on the map also covers a part of the high house. */
export const LOW = [[549.98, 231.65], [587.09, 199.24], [594.43, 207.11], [557.87, 240.24]]
export const HIGH = [[512.82, 265.88], [549.98, 231.65], [557.87, 240.24], [520.7, 274.46]]
const HALL = 4.8
const TOP = 12.9
/** Free height of the ways through the high part. */
const PASSAGE = 4.1
/** The ways through as metres from the low hall: people, coaches, people. */
export const WAYS = [[23.8, 28.2], [31, 38.2], [39.9, 44.6]]
const CANOPY = { depth: 3, under: 3.25, top: 3.6 }

/** Coaches at some of the bays. The first point is the end beside the building. */
export const COACHES = [
  { bay: [[571.8, 204.1], [555.7, 205.2]], colour: rgb('#3b3f43'), name: 'LUX', lit: true },
  { bay: [[559.8, 214.8], [544.8, 215.3]], colour: rgb('#c9cdd0') },
  { bay: [[544.9, 230.8], [528.8, 231.7]], colour: rgb('#3b3f43'), name: 'LUX' },
]
const YARD = [[526, 231.5], [533, 223.5], [544, 212.5], [555, 202.5], [560.5, 197], [570, 189.2], [577, 186.3], [584, 185.3], [592, 186], [591.5, 189.5], [584.1, 195.85], [547, 228.3], [531.5, 243], [525.5, 248.6], [518.8, 251], [518.8, 243]]
/** The map calls this once for each of the two houses. The same area twice would cancel itself out in the ground picture. */
export const roads = (list) => (list.some((r) => r.line === YARD) ? list : [...list, { kind: 'pedestrian', surface: 'asphalt', area: true, cleared: true, line: YARD }])

const GREY = rgb('#777c7d')
const PALE = rgb('#8f9290')
const DARK = rgb('#1e2224')
const FASCIA = rgb('#a3a29b')
const TIMBER = rgb('#9a7148')
const SEAT = rgb('#b5652f')
const STONE = rgb('#8b8a84')
const BROWN = rgb('#2f2119')
const PAVING = rgb('#6d6a66')
const MIRROR = rgb('#4d6373')
const RED = [0.8, 0.02, 0.012]
const WHITE = [1.15, 1.2, 1.2]
const AMBER = [1.2, 0.5, 0.05]

export const keepOut = ({ id }) => (id === ids[0] ? COACHES.map(({ bay: [[x, z], [p, q]] }) => ({ ring: [[x, z - 2], [x, z + 2], [p, q + 2], [p, q - 2]], height: 3.7 })) : [])

export function build(ctx, site) {
  const random = rng(site.id)
  const ring = site.id === ids[0] ? LOW : HIGH
  const { base, low } = footing(site, ring)
  const y = (h) => base + h
  const walls = ring.map((_, i) => fromLeft(wallOf(ring, i)))
  const part = { ...site, ctx, random, ring, walls, y, low }
  if (site.id === ids[0]) hall(part)
  else highPart(part)
}

/** Roof on dark posts along a wall, with wooden beams and a net of small lights at its edge. */
function canopy({ ctx, far, y, low, ground, random }, wall, s0, s1, first = s0 + 0.3) {
  const { depth, under, top } = CANOPY
  ctx.plaster.box(wall, s0, s1, y(under + 0.12), y(top), 0, depth, FASCIA, { topColour: SNOW })
  ctx.plaster.box(wall, s0, s1, y(top - 0.02), y(top + 0.12), depth - 0.12, depth + 0.03, FASCIA, { back: true, topColour: SNOW })
  if (!far) for (let s = s0 + 0.5; s < s1; s += 1.2) ctx.wood.box(wall, s - 0.05, s + 0.05, y(under - 0.02), y(under + 0.13), 0, depth - 0.1, TIMBER)
  for (let s = first; s < s1; s += 5.4) {
    ctx.metal.box(wall, s - 0.1, s + 0.1, low - 0.2, y(under + 0.12), depth - 0.45, depth - 0.25, DARK, { back: true })
    const [x, , z] = wall.at(s, 0, depth - 0.35)
    ctx.colliders.push({ x, z, r: 0.14 })
  }
  for (let s = s0 + 3; s < s1; s += 6) {
    ctx.glow.box(wall, s - 0.6, s + 0.6, y(under + 0.07), y(under + 0.12), 1.2, 1.32, WHITE)
    ctx.field.add(...wall.at(s, y(under - 0.3), 1.4), '#fff0d8', 11, 8)
  }
  fairyLights(ctx, wall, { s0, s1, y: y(top - 0.05), d: depth + 0.06, drop: 0.6, step: 0.2, random })
  paving(ctx.plaster, wall, { s0, s1, d0: 0, d1: depth, ground, colour: PAVING, step: 4 })
}

function bench({ ctx, ground }, wall, s, d = 0.75) {
  const [x, , z] = wall.at(s, 0, d)
  const h = ground(x, z)
  for (const e of [-0.8, 0.8]) ctx.plaster.box(wall, s + e - 0.16, s + e + 0.16, h, h + 0.42, d - 0.24, d + 0.24, STONE, { back: true })
  ctx.wood.box(wall, s - 1, s + 1, h + 0.42, h + 0.48, d - 0.24, d + 0.24, SEAT, { back: true })
  const [a, b] = [wall.at(s - 0.9, 0, d), wall.at(s + 0.9, 0, d)]
  ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.24, y1: h + 0.48 })
}

function bin({ ctx, ground }, wall, s) {
  const [x, , z] = wall.at(s, 0, 0.4)
  const h = ground(x, z)
  ctx.metal.box(wall, s - 0.2, s + 0.2, h, h + 0.95, 0.2, 0.6, GREY, { back: true })
  ctx.colliders.push({ x, z, r: 0.25 })
}

function hall(part) {
  const { ctx, far, ring, walls: [platform, end, street, joint], y, low, random, ground } = part
  ctx.colliders.push({ ring })
  for (const wall of [platform, end, street, joint]) face(ctx.plaster, wall, 0, wall.length, low - 0.3, y(HALL), wall === street ? PALE : GREY)
  flatRoof(ctx, ring, y(HALL), GREY, { rim: 0.25, over: 0.05 })
  const L = street.length
  // Nobody sees the benches through the high windows.
  const glass = (wall, s0, s1, h0, h1, look = {}) => ribbon(ctx, wall, { s0, s1, y0: y(h0), top: y(h1), bay: 1.5, d: 0.03, random, lit: 0.9, levels: [0.6, 0.9], run: 5, behind: h0 > 1.5 ? ['empty'] : ['hall'], colour: DARK, far, ...look })
  const joints = (wall, s0, s1, step) => {
    if (!far) for (let s = s0; s <= s1; s += step) face(ctx.plaster, wall, s - 0.015, s + 0.015, low, y(HALL), DARK, 0.008)
  }

  // Soola street: a long row of high windows below the canopy, then the parcel office at the end.
  canopy(part, street, 0, 36)
  glass(street, 0.4, 7, 0.4, 2.9)
  glass(street, 7.6, 33, 2.15, 2.85)
  glass(street, 33.8, 35.6, 0.05, 2.7, { lit: 1, bay: 0.9 })
  face(ctx.plaster, street, 0, 36, y(2.9), y(CANOPY.under + 0.12), DARK, 0.02)
  joints(street, 9, L, 3)
  for (const s of [11, 16.2, 21.6, 27]) bench(part, street, s)
  for (const s of [13.6, 30.5]) bin(part, street, s)
  glass(street, 36.8, 39.6, 1.95, 2.4)
  ctx.metal.box(street, 40.4, 41.5, y(0), y(2.3), 0, 0.05, rgb('#c9cbca'))
  poster(ctx, street, { s0: 40.55, s1: 41.35, y0: y(1), y1: y(2.1), d: 0.05, depth: 0.03, picture: 'snow' })
  for (const s of [43, 45]) {
    ctx.metal.box(street, s, s + 1.8, y(3), y(4.1), 0, 0.03, DARK)
    if (!far) for (let k = 0; k < 8; k++) ctx.metal.box(street, s + 0.05, s + 1.75, y(3.05 + k * 0.13), y(3.11 + k * 0.13), 0.03, 0.06, GREY)
  }
  bicycles(part, street, 43.4, 47.6)
  names(part, street)
  for (const s of [38, 45]) ctx.field.add(...street.at(s, y(3), 1.5), '#fff0d8', 8, 7)

  // The end towards the car park has plain plates and two doors.
  joints(end, 2.4, end.length, 2.4)
  for (const s of [3, 7.4]) ctx.metal.box(end, s, s + 1.1, y(0), y(2.2), 0, 0.05, DARK)
  ctx.field.add(...end.at(5.4, y(3), 1), '#fff0d8', 6, 7)

  // The side of the platforms. The hall for passengers is the glass part next to the higher house.
  canopy(part, platform, 3, platform.length)
  glass(platform, 24, 38, 0.15, 2.9)
  glass(platform, 40.6, 48.8, 0.15, 2.9)
  glass(platform, 5, 23, 2.1, 2.85)
  ctx.metal.box(platform, 38.2, 40.4, y(0), y(2.9), 0, 0.05, DARK)
  glass(platform, 38.35, 40.25, 0.05, 2.6, { d: 0.06, lit: 1, bay: 0.95 })
  face(ctx.plaster, platform, 3, platform.length, y(2.9), y(CANOPY.under + 0.12), DARK, 0.02)
  for (const s of [7, 13, 19, 31]) bench(part, platform, s)
  bin(part, platform, 22.6)
  departures(part, platform, 36)
  for (const { bay: [a, b], ...look } of COACHES) {
    const long = Math.hypot(a[0] - b[0], a[1] - b[1])
    const ahead = [(a[0] - b[0]) / long, (a[1] - b[1]) / long]
    coach(ctx, { ...look, far, ahead, front: [a[0] + ahead[0] / 2, a[1] + ahead[1] / 2], ground: ground(...a) })
  }
}

/** Red letters stand on the canopy, and the name of the parcel office is on the wall. */
function names({ ctx, y, far }, wall) {
  const red = (text, s, width) => lettering(ctx.glow, wall, text, { s, y: y(3.95), height: 1.35, width, weight: 0.17, d: 2.7, depth: 0.12, colour: RED, font: STREET, sides: !far, back: true })
  red('Tartu Bussijaam', 27.6, 12.4)
  const cube = { s: 19.9, y: y(4.75), d: 2.8, colour: RED }
  disc(ctx.glow, wall, { ...cube, r: 1.05, inner: 0.85, from: 90, to: 450, parts: 6 })
  for (const a of [90, 210, 330]) {
    const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
    const point = (r, side) => wall.at(cube.s + c * r - s * side, cube.y + s * r + c * side, cube.d)
    ctx.glow.poly([point(0, -0.08), point(0.9, -0.08), point(0.9, 0.08), point(0, 0.08)], [wall.n[0], 0, wall.n[1]], RED)
  }
  if (!far) {
    ctx.metal.box(wall, 18.9, 33.9, y(3.86), y(3.93), 2.66, 2.74, DARK, { back: true })
    for (let s = 19; s < 34; s += 2.4) ctx.metal.box(wall, s, s + 0.06, y(CANOPY.top), y(5.2), 2.6, 2.66, DARK, { back: true })
  }
  ctx.field.add(...wall.at(27, y(4.8), 4), '#ff5a40', 5, 8)
  for (const [a, b, colour] of [[37, 37.45, [1.1, 0.06, 0.06]], [37.45, 37.9, [0.03, 0.25, 0.9]]]) ctx.glow.box(wall, a, b, y(3.25), y(4.1), 0.03, 0.1, colour)
  lettering(ctx.glow, wall, 'cargobus', { s: 40.4, y: y(3.45), height: 0.7, width: 4.2, weight: 0.2, d: 0.04, depth: 0.08, colour: WHITE, font: STREET, sides: false })
}

/** Board with lines of light in place of times, because the real times change each day. */
function departures({ ctx, y }, wall, s) {
  ctx.metal.box(wall, s - 1.1, s + 1.1, y(2.1), y(3.1), 1.5, 1.62, DARK, { back: true })
  for (let k = 0; k < 6; k++) for (const [a, b] of [[-1, -0.7], [-0.55, 0.2 + 0.12 * (k % 3)], [0.75, 0.95]]) face(ctx.glow, wall, s + a, s + b, y(2.95 - k * 0.14), y(3.01 - k * 0.14), AMBER, 1.63)
}

function bicycles({ ctx, ground }, wall, s0, s1) {
  for (let s = s0; s <= s1; s += 0.8) {
    const [x, , z] = wall.at(s, 0, 0.8)
    const h = ground(x, z)
    for (const d of [0.45, 1.15]) ctx.metal.box(wall, s - 0.025, s + 0.025, h, h + 0.75, d - 0.025, d + 0.025, GREY, { back: true })
    ctx.metal.box(wall, s - 0.025, s + 0.025, h + 0.7, h + 0.75, 0.45, 1.15, GREY, { back: true })
  }
  const [a, b] = [wall.at(s0, 0, 0.8), wall.at(s1, 0, 0.8)]
  ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.4, y1: ground(a[0], a[2]) + 0.75 })
}

/** Glass storeys above the ways from the street to the platforms. The end beside Tasku touches that house. */
function highPart(part) {
  const { ctx, far, ring, walls: [platform, joint, street, tasku], y, low, random } = part
  const L = platform.length
  ctx.colliders.push({ ring, y0: y(PASSAGE) })
  const sides = [[platform, (s) => s], [street, (s) => street.length - s]]
  const solid = [[0, WAYS[0][0]], [WAYS[0][1], WAYS[1][0]], [WAYS[1][1], WAYS[2][0]], [WAYS[2][1], L]]
  const spot = (from, side) => {
    const [wall, place] = sides[side]
    const [x, , z] = wall.at(place(side ? (from * street.length) / L : from), 0)
    return [x, z]
  }
  for (const [a, b] of solid) {
    const block = [spot(b, 0), spot(a, 0), spot(a, 1), spot(b, 1)]
    ctx.colliders.push({ ring: block, y1: y(PASSAGE) })
    for (const i of [1, 3]) {
      const wall = fromLeft(wallOf(block, i))
      face(ctx.plaster, wall, 0, wall.length, low - 0.3, y(PASSAGE), BROWN)
      if (!far) for (let s = 1.2; s < wall.length; s += 1.2) face(ctx.plaster, wall, s - 0.015, s + 0.015, low, y(PASSAGE), DARK, 0.01)
    }
  }
  flat(ctx.snow, ring, y(TOP) + 0.1, SNOW)
  ctx.plaster.concave(ring.map(([x, z]) => [x, y(PASSAGE), z]), [0, -1, 0], DARK)
  for (const [a, b] of WAYS) for (const k of [0.25, 0.75]) {
    const [p, q] = [spot((a + b) / 2, 0), spot((a + b) / 2, 1)]
    const [x, z] = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
    ctx.glow.poly([[-0.5, -0.12], [0.5, -0.12], [0.5, 0.12], [-0.5, 0.12]].map(([u, v]) => [x + u, y(PASSAGE) - 0.02, z + v]), [0, -1, 0], WHITE)
    ctx.field.add(x, y(PASSAGE - 0.5), z, '#ffe9cc', 9, 7)
  }
  sides.forEach(([wall, place], side) => {
    const span = ([a, b]) => [place(a), place(b)].toSorted((p, q) => p - q)
    for (const piece of solid) {
      const [s0, s1] = span(piece)
      const shop = piece === solid[0]
      face(ctx.plaster, wall, s0, s1, low - 0.3, y(PASSAGE), shop ? DARK : BROWN)
      if (shop) ribbon(ctx, wall, { s0: s0 + 0.3, s1: s1 - 0.3, y0: y(0.3), top: y(2.9), bay: 1.7, d: 0.03, random, lit: 0.95, levels: [0.7, 1], run: 16, behind: side ? ['grocery'] : ['cafe'], colour: DARK, far })
    }
    const [c0, c1] = span([0, WAYS[0][0] - 0.4])
    canopy(part, wall, c0, c1, side ? c0 + 2 : c0 + 5)
    if (!side) for (const s of [6, 15]) bench(part, wall, s)
    mirror(wall)
  })
  mirror(joint, HALL)
  face(ctx.plaster, joint, 0, joint.length, y(PASSAGE), y(HALL), GREY)
  face(ctx.plaster, tasku, 0, tasku.length, y(PASSAGE), y(TOP + 0.3), GREY)
  // Black panel of the kiosk beside its door.
  const kiosk = street.length - 11
  ctx.metal.box(street, kiosk - 0.55, kiosk + 0.55, y(0.4), y(2.8), 0.04, 0.12, DARK)
  lettering(ctx.glow, street, 'R', { s: kiosk, y: y(1.5), height: 0.8, weight: 0.24, d: 0.12, depth: 0.03, colour: WHITE, font: STREET, sides: false })
  if (!far) for (const s of [3.2, 5]) ctx.metal.box(street, s, s + 0.9, y(2.4), y(3.2), 0.02, 0.06, [0.02, 0.09, 0.4])

  /** Large plates of dark mirror glass. Some rooms behind them are lit. */
  function mirror(wall, from = PASSAGE) {
    const W = wall.length
    const rows = 3
    const step = (TOP - from) / rows
    for (let k = 0; k < rows; k++) {
      const h = from + k * step
      ribbon(ctx, wall, { s0: 0.12, s1: W - 0.12, y0: y(h + 0.08), top: y(h + step - 0.04), bay: 3.4, d: 0.02, random, lit: 0.14, levels: [0.12, 0.3], run: 2, office: true, colour: PALE, far })
      ctx.metal.box(wall, 0, W, y(h), y(h + 0.08), 0, 0.06, MIRROR)
    }
    ctx.metal.box(wall, 0, W, y(TOP - 0.04), y(TOP + 0.3), -0.2, 0.06, PALE, { back: true, topColour: SNOW })
    for (const s of [0, W - 0.12]) ctx.metal.box(wall, s, s + 0.12, y(from), y(TOP), 0, 0.08, PALE)
  }
}
