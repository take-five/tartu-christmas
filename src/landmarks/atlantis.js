import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, curtain, face, flat, flatRoof, footing, frontFrame, rectangle } from './parts/building.js'
import { within } from './parts/frames.js'
import { lettering } from './parts/lettering.js'
import { RIVER } from './parts/riverGlyphs.js'

// Atlantise maja from 1969 on the bank opposite the old town, with a round pavilion that stands on columns
// towards the river. A dance academy, a dance school and a cafe use it today. The names and the blue light follow
// an evening photo on visittartu.com (Kaspar Kivaste). The heights are from survey data, and the rows of small
// windows are from aerial photos of 2022 to 2024.
export const ids = [30224211]
/** The map has the pavilion and the shed of the yard as houses of their own. */
export const replaces = [30223137, 226539375]
const [FLOOR, EAVE, UPPER, STAIR] = [3.1, 7.8, 11.7, 8.8]
const PAVILION = { s: -5.4, p: 30.6, r: 10 }
const SIDES = 36
/** Sides of the pavilion between two posts. */
const BAY = 3
const HALL = 36.7
/** Shed and walled yard at the end towards the car park, along the front and behind it. */
const SHED = { s0: 11.5, s1: 17.5, p0: 36.7, p1: 48 }
const YARD = { s1: 30.6, p1: 48, top: 2.8 }

const WHITE = rgb('#dcdad3')
const SHADE = rgb('#9b9a94')
const DARK = rgb('#3d4145')
const STEEL = rgb('#565d63')
const NEON = [2.1, 2.2, 2.4]
const CYAN = [0.08, 1.5, 1.7]
const GLOBE = [3, 2.7, 2.2]
/** Blue floodlight on a white panel, from its lower to its upper edge. */
const BLUES = [[0.02, 0.17, 0.62], [0.03, 0.34, 0.95], [0.02, 0.22, 0.75]]

const frameOf = (site) => frontFrame(site.ring, site.ring.length - 1)

/** Outline of the pavilion, for collisions and for the tests. `bulge` moves the middle of each bay further out. */
export function pavilion(site, grow = 0, bulge = 0) {
  const front = frameOf(site)
  return Array.from({ length: SIDES }, (_, k) => {
    const a = (k / SIDES) * Math.PI * 2
    const r = PAVILION.r + grow + (k % BAY ? bulge : 0)
    const [x, , z] = front.at(PAVILION.s + Math.cos(a) * r, 0, -PAVILION.p + Math.sin(a) * r)
    return [x, z]
  }).reverse()
}

/** Outline of the shed and the yard. */
export const yard = (site) => rectangle(frameOf(site), SHED.s0, YARD.s1, HALL, YARD.p1)

export const keepOut = (site) => [pavilion(site), yard(site)]

export function build(ctx, site) {
  const { far } = site
  const random = rng(ids[0])
  const front = frameOf(site)
  const { base, low } = footing(site)
  const main = rectangle(front, 0, 30.6, 0, HALL)
  // The map leaves out a corner of the hall, where a player would stand inside it.
  ctx.colliders.push({ ring: site.ring }, { ring: main }, { ring: yard(site) })
  const [north, river, end] = [wallOf(main, 0), wallOf(main, 3), wallOf(main, 2)]

  lattice(ctx, north, base, low, far)
  // Recessed ground floor, white band, long window, and an upper band in blue light.
  face(ctx.plaster, river, 0, river.length, low - 0.3, base + 0.3, SHADE)
  curtain(ctx, river, { y0: base + 0.3, y1: base + FLOOR - 0.5, floors: 1, spandrel: 0, bay: 2.3, random, lit: 0.8, levels: [0.5, 0.9], far, d: -0.02, shelves: false })
  curtain(ctx, river, { y0: base + FLOOR + 0.9, y1: base + EAVE - 1.5, floors: 1, spandrel: 0, bay: 1.9, random, lit: 0.85, levels: [0.45, 0.9], run: 6, far, d: 0.1, shelves: false })
  band(ctx, river, 0, river.length, base + FLOOR - 0.5, base + FLOOR + 0.9)
  band(ctx, river, 0, river.length, base + EAVE - 1.5, base + EAVE + 0.2)
  flood(ctx, river, 0, river.length - 0.02, base + EAVE - 1.45, base + EAVE + 0.15, 0.36)
  for (const [wall, dark] of [[wallOf(main, 1), false], [end, true]]) {
    face(ctx.plaster, wall, 0, wall.length, low - 0.3, base + EAVE, WHITE)
    // Small windows in one row, as the aerial photos show them.
    row(wall, dark ? 6 : 14, dark ? 13 : 4, dark ? 28 : 34, base + 5.4, 1.1)
  }
  flatRoof(ctx, main, base + EAVE, WHITE)
  const hall = rectangle(front, 18.9, 28.6, 6, 24.6)
  hall.forEach((_, i) => face(ctx.plaster, wallOf(hall, i), 0, wallOf(hall, i).length, base + EAVE, base + UPPER - 0.35, WHITE))
  flatRoof(ctx, hall, base + UPPER - 0.35, WHITE)

  // Low part on the street side.
  const annex = rectangle(front, 30.6, 38.4, 0, 31)
  annex.forEach((_, i) => face(ctx.plaster, wallOf(annex, i), 0, wallOf(annex, i).length, low - 0.3, base + FLOOR, WHITE))
  row(wallOf(annex, 1), 14, 2.2, 24.8, base + 1.2, 1)
  flatRoof(ctx, annex, base + FLOOR, WHITE, { rim: 0.5 })
  service()

  // Glass staircase at the corner where the pavilion joins.
  const stair = rectangle(front, -2.2, 1.7, 18.8, 24.6)
  stair.forEach((_, i) => {
    const wall = wallOf(stair, i)
    if (i % 2) curtain(ctx, wall, { y0: low, y1: base + STAIR - 0.5, floors: 4, spandrel: 0, bay: 1.3, random, lit: 0.9, levels: [0.5, 0.8], run: 5, far, d: 0.02, shelves: false })
    else face(ctx.plaster, wall, 0, wall.length, low, base + STAIR - 0.5, WHITE)
  })
  flatRoof(ctx, stair, base + STAIR - 0.35, WHITE, { rim: 0.3 })
  tower()
  names()

  round(ctx, site, front, base, random, far)
  for (const [wall, s, colour] of [[river, 20, '#4f9dff'], [river, 27, '#4f9dff'], [river, 34, '#4f9dff'], [north, 5], [north, 12], [north, 19], [north, 26]]) {
    ctx.field.add(...wall.at(s, base + 3.2, 5.5), colour ?? '#e8ecff', 34, 17)
  }

  function row(wall, count, s0, s1, y, w) {
    for (let k = 0; k < count; k++) {
      const s = s0 + ((s1 - s0) * k) / (count - 1)
      curtain(ctx, wall, { s0: s - w / 2, s1: s + w / 2, y0: y, y1: y + 1.1, floors: 1, spandrel: 0, bay: w, random, lit: 0.35, levels: [0.3, 0.7], far, d: 0.03, shelves: false })
    }
  }

  function service() {
    const shed = rectangle(front, SHED.s0, SHED.s1, SHED.p0, SHED.p1)
    shed.forEach((_, i) => face(ctx.plaster, wallOf(shed, i), 0, wallOf(shed, i).length, low - 0.3, base + YARD.top, WHITE))
    flatRoof(ctx, shed, base + YARD.top, WHITE, { rim: 0.2 })
    const across = within(front, 0, -YARD.p1, [0, -1])
    const along = within(front, YARD.s1, 0, [1, 0])
    for (const [wall, a, b] of [[across, [SHED.s1, -YARD.p1], [YARD.s1, -YARD.p1]], [along, [YARD.s1, -HALL], [YARD.s1, -YARD.p1]]]) {
      const [p, q] = [a, b].map(([s, d]) => front.at(s, 0, d))
      const length = Math.hypot(q[0] - p[0], q[2] - p[2])
      const r = [(q[0] - p[0]) / length, (q[2] - p[2]) / length]
      const frame = { r, n: wall.n, at: (s, y, d = 0) => [p[0] + r[0] * s + wall.n[0] * d, y, p[2] + r[1] * s + wall.n[1] * d] }
      ctx.plaster.box(frame, 0, length, low - 0.3, base + YARD.top, -0.25, 0, WHITE, { back: true })
      ctx.snow.box(frame, 0, length, base + YARD.top, base + YARD.top + 0.09, -0.27, 0.02, SNOW, { back: true })
    }
  }

  /** The square sign tower above the stairs, with its mast. */
  function tower() {
    const [s, p, y] = [-0.2, 21.6, base + STAIR]
    ctx.plaster.box(front, s - 1.5, s + 1.5, y, y + 2.6, -p - 1.5, -p + 1.5, DARK, { back: true })
    ctx.snow.box(front, s - 1.5, s + 1.5, y + 2.6, y + 2.68, -p - 1.5, -p + 1.5, SNOW, { back: true })
    for (const way of [[-1, 0], [0, 1]]) flood(ctx, within(front, s + way[0] * 1.5, -p + way[1] * 1.5, way), -1.4, 1.4, y + 0.1, y + 2.5, 0.03)
    ctx.metal.box(front, s - 0.05, s + 0.05, y + 2.6, y + 6.4, -p - 0.05, -p + 0.05, WHITE, { back: true })
  }

  function names() {
    const L = river.length
    const roof = { height: 1, weight: 0.17, depth: 0.14, colour: NEON, font: RIVER, sides: !far, back: true }
    lettering(ctx.glow, river, 'ATLANTISE MAJA', { ...roof, s: L - 7, y: base + EAVE + 0.55, d: 0.1 })
    for (const s of [L - 12, L - 8.6, L - 5.3, L - 2]) ctx.metal.box(river, s - 0.03, s + 0.03, base + EAVE, base + EAVE + 1.4, 0.02, 0.08, STEEL, { back: true })
    // Dark letters on a lit white board.
    ctx.glow.box(river, L - 7.6, L - 0.1, base + EAVE - 1.42, base + EAVE + 0.12, 0.36, 0.42, [0.85, 0.9, 1])
    const words = { height: 0.5, weight: 0.17, d: 0.42, depth: 0.03, colour: DARK, font: RIVER, sides: false }
    lettering(ctx.paint, river, 'TARTU', { ...words, s: L - 1.35, y: base + EAVE - 0.55 })
    lettering(ctx.paint, river, 'TANTSUAKADEEMIA', { ...words, s: L - 3.85, width: 7, y: base + EAVE - 1.28 })
    // The dance school has its name on the roof of the pavilion, beside the tower.
    const [s, p] = [PAVILION.s - 5.2, PAVILION.p - 7.3]
    const school = within(front, s, -p, [-0.8, 0.6])
    const lit = { depth: 0.14, d: 0, colour: CYAN, font: RIVER, sides: !far, back: true, lean: 0.12 }
    lettering(ctx.glow, school, 'SHATÉ', { ...lit, s: 0, y: base + 10.2, height: 1.3, weight: 0.2 })
    lettering(ctx.glow, school, 'TANTSUKOOL', { ...lit, s: 0, y: base + 9.35, height: 0.55, weight: 0.18 })
    for (const k of [-2, 0, 2]) ctx.metal.box(school, k - 0.04, k + 0.04, base + EAVE, base + 10.6, -0.1, -0.03, STEEL, { back: true })
    ctx.field.add(...school.at(0, base + 10.4, 2), '#4fe6ff', 12, 12)
  }
}

const band = (ctx, wall, s0, s1, y0, y1) => ctx.plaster.box(wall, s0, s1, y0, y1, 0, 0.35, WHITE)

/** A panel in blue light, which is strongest at half height. */
function flood(ctx, wall, s0, s1, y0, y1, d) {
  BLUES.forEach((blue, k) => face(ctx.glow, wall, s0, s1, y0 + ((y1 - y0) * k) / BLUES.length, y0 + ((y1 - y0) * (k + 1)) / BLUES.length, blue, d))
}

/** Concrete screen: four rows of deep square cells. */
function lattice(ctx, wall, base, low, far) {
  const L = wall.length
  // The ground floor lies in the shade of the screen and has one door.
  face(ctx.plaster, wall, 0, L, low - 0.3, base + FLOOR, SHADE)
  for (const [s0, s1] of [[2, 9], [12, 19], [21, 28]]) face(ctx.pane, wall, s0, s1, base + 0.7, base + 2.4, DARK, 0.03)
  face(ctx.plaster, wall, 0, L, base + FLOOR, base + EAVE, DARK)
  const [y0, y1] = [base + FLOOR, base + EAVE + 0.2]
  const [rows, columns] = [4, far ? 11 : 22]
  for (let r = 0; r <= rows; r++) ctx.plaster.box(wall, 0, L, y0 + ((y1 - y0) * r) / rows - 0.22, y0 + ((y1 - y0) * r) / rows + 0.22, 0, 0.5, WHITE)
  for (let k = 0; k <= columns; k++) {
    const s = Math.max(0.24, Math.min(L - 0.24, (L * k) / columns))
    ctx.plaster.box(wall, s - 0.24, s + 0.24, y0, y1, 0, 0.45, WHITE)
  }
}

function round(ctx, site, front, base, random, far) {
  const ring = pavilion(site)
  const [low, high] = [pavilion(site, 0.35), pavilion(site, 0.45, 0.35)]
  const centre = front.at(PAVILION.s, 0, -PAVILION.p)
  const levels = { slab: base + 2.55, sill: base + 3.75, head: base + 6.4, top: base + 8.9 }
  const [ox, , oz] = front.at(0, 0)
  // The pavilion reaches past the end of the hall, and its wall shows there.
  const inHall = (x, z) => (x - ox) * front.r[0] + (z - oz) * front.r[1] > 0.1 && -(x - ox) * front.n[0] - (z - oz) * front.n[1] < HALL
  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    const hidden = [0, wall.length].every((s) => inHall(wall.at(s, 0)[0], wall.at(s, 0)[2]))
    const [lower, upper] = [wallOf(low, i), wallOf(high, i)]
    const quad = (builder, a, ya, b, yb, normal, colour) => builder.poly([a.at(0, ya), a.at(a.length, ya), b.at(b.length, yb), b.at(0, yb)], normal, colour)
    const out = [wall.n[0], 0, wall.n[1]]
    if (!hidden) {
      curtain(ctx, wall, { y0: levels.sill, y1: levels.head, floors: 1, spandrel: 0, bay: 1.8, random, lit: 0.95, levels: [0.6, 0.95], run: 6, far, shelves: false })
      face(ctx.plaster, lower, 0, lower.length, levels.slab, levels.sill, WHITE)
      quad(ctx.plaster, lower, levels.slab, wall, levels.slab, [0, -1, 0], WHITE)
      quad(ctx.snow, lower, levels.sill, wall, levels.sill, [0, 1, 0], SNOW)
      quad(ctx.plaster, upper, levels.head, wall, levels.head, [0, -1, 0], WHITE)
    }
    const foot = hidden ? base + EAVE : levels.head
    flood(ctx, upper, 0, upper.length, foot, levels.top, 0)
    quad(ctx.plaster, wall, base + EAVE, wall, levels.top, out.map((v) => -v), WHITE)
    quad(ctx.snow, upper, levels.top, wall, levels.top, [0, 1, 0], SNOW)
    if (i % BAY !== BAY - 1) return
    // A post in front of the glass between two bays carries a globe lamp.
    const [y0, y1] = [hidden ? base + EAVE : levels.slab, levels.top + 1.1]
    const post = wallOf(low, i)
    ctx.metal.box(post, -0.1, 0.1, y0, y1, 0, 0.32, STEEL, { back: true })
    ctx.glow.add(new THREE.SphereGeometry(0.27, far ? 6 : 12, far ? 4 : 8), new THREE.Matrix4().makeTranslation(...post.at(0, y1 + 0.2, 0.16)), GLOBE)
    if (hidden) return
    ctx.field.add(...post.at(0, levels.slab - 0.9, -1.5), '#ffd078', 12, 9)
    ctx.field.add(...post.at(0, levels.head + 1.2, 3), '#4f9dff', 11, 9)
  })
  flat(ctx.snow, ring, base + EAVE + 0.1, SNOW)
  const under = new THREE.CylinderGeometry(PAVILION.r, PAVILION.r, 0.3, SIDES)
  ctx.plaster.add(under, new THREE.Matrix4().makeTranslation(centre[0], levels.slab + 0.1, centre[2]), SHADE)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    const [x, , z] = front.at(PAVILION.s + Math.cos(a) * 7.5, 0, -PAVILION.p + Math.sin(a) * 7.5)
    if (inHall(x, z)) continue
    const sides = far ? 6 : 16
    columnAt(ctx.plaster, [x, site.ground(x, z) - 0.5, z], levels.slab, 0.36, WHITE, sides)
    // The columns widen below the floor like mushrooms.
    ctx.plaster.add(new THREE.CylinderGeometry(1.25, 0.36, 0.8, sides, 1, true), new THREE.Matrix4().makeTranslation(x, levels.slab - 0.4, z), WHITE)
    ctx.colliders.push({ x, z, r: 0.45 })
  }
}
