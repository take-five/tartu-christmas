import { rng } from '../random.js'
import { SNOW } from '../city/building.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { face } from './parts/building.js'
import { leftToRight } from './parts/frames.js'
import { disc } from './parts/shapes.js'
import { streetPlate } from './parts/streetPlate.js'
import { windowWall } from './parts/windowWall.js'
import { BLOCKS, DOOR, FOOT, FRONT, RIIA, RING, STAIRS, Y, bend, strips } from './greyHouse/plan.js'
import { aroundCorner, boards, smile } from './greyHouse/signs.js'

// The "grey house", Riia 15b, a house of flats and shops from 1938. The KGB cells museum is in its cellar, and people go in through the
// door to the stairs. The outline and heights are from the 3D building model of the Land Board. The fronts were measured in photos on
// Wikimedia Commons ("KGB Cells Museum (Tartu, Estonia).01.jpg", 2023, and "KGB kongid.jpg", 2024) and on Mapillary, which were only looked at.
export const ids = [714661]

/** The corner in front of the café. The survey has a spruce there, and the photos show none. */
export const keepOut = () => [[[-140.2, 773.5], [-137.5, 776.5], [-141.5, 778.5], [-144.5, 776]]]

const GREY = rgb('#7f7a73')
const LIGHT = rgb('#8d8880')
const WHITE = rgb('#dcdcd6')
const WOOD = rgb('#7c4322')
const DARK = rgb('#26282b')
const TIN = rgb('#8f979c')
const STONE = rgb('#9b978e')
const ROWS = [25.35, 28.85, 32.25]
const HIGH = 1.32
/** Windows of the round corner in each storey, as [lower edge, height]. */
const TALL = [[24.65, 2.25], [28.2, 2.3], [31.65, 2.1]]
/** Glass stands this far behind the wall. */
const GLASS = -0.2

function wall(c, w, x0, x1, y0, y1, openings, options = {}) {
  c.ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.55)
  windowWall(c.ctx, w.raw, [x0, x1, y0, y1], openings, GREY, { far: !c.near, random: c.random, frame: WHITE, panes: 'pair', lit: 0.45, plain: false, ...options })
}
const block = (c, w, x0, x1, y0, y1, d, colour = GREY) => {
  c.ctx.plaster.surface = 0
  c.ctx.plaster.box(w, x0, x1, y0, y1, 0, d, colour, { topColour: SNOW })
}

/** The bands and the wide eaves of one straight or bent piece of wall. The tin edge is the last one. */
function bands(c, w, x0 = 0, x1 = w.length, eaves = true) {
  block(c, w, x0, x1, Y.shops, Y.band, 0.12)
  if (c.near) block(c, w, x0, x1, 34.42, 34.62, 0.07)
  if (!eaves) return
  block(c, w, x0, x1, 36.1, 36.3, 0.12)
  block(c, w, x0, x1, 36.3, Y.eaves, 0.3)
  c.ctx.metal.box(w, x0, x1, Y.eaves, Y.eaves + 0.14, -0.3, 0.45, TIN, { back: true, topColour: SNOW })
}

/** Three storeys with a round window above each axis, and flat pilasters with leaves at their heads between them. */
function storeys(c, w, x0, x1, axes) {
  const { ctx, near } = c
  wall(c, w, x0, x1, Y.shops, Y.eaves, axes.flatMap((x) => ROWS.map((y) => ({ x, w: 1.45, y, h: HIGH }))))
  bands(c, w, x0, x1)
  for (const x of axes) {
    disc(ctx.paint, w, { s: x, y: 35.35, r: 0.36, d: 0.02, colour: LIGHT, parts: 16 })
    disc(ctx.metal, w, { s: x, y: 35.35, r: 0.29, d: 0.03, colour: DARK, parts: 16 })
    if (!near) continue
    for (const k of [-1, 1]) block(c, w, x + k * 0.46 - 0.12, x + k * 0.46 + 0.12, 35.38, 35.45, 0.08)
    for (const y of ROWS) {
      ctx.metal.box(w, x - 0.78, x + 0.78, y - 0.06, y, 0, 0.1, TIN, { topColour: SNOW })
      // A sunk field below each window, drawn as its frame.
      const [low, high] = y === ROWS[0] ? [24.6, 25.1] : [y - 1.95, y - 0.35]
      for (const [p, q, a, b] of [[-0.55, 0.55, low, low + 0.05], [-0.55, 0.55, high - 0.05, high], [-0.55, -0.5, low + 0.05, high - 0.05], [0.5, 0.55, low + 0.05, high - 0.05]]) block(c, w, x + p, x + q, a, b, 0.025, LIGHT)
    }
  }
  const posts = [axes[0] - 1.05, ...axes.slice(1).map((x, k) => (x + axes[k]) / 2), axes.at(-1) + 1.05]
  posts.forEach((s, k) => {
    const wide = k && k < posts.length - 1
    block(c, w, s - (wide ? 0.42 : 0.1), s + (wide ? 0.42 : 0.1), Y.band, 33.72, near ? 0.07 : 0.02)
    if (!near || !wide) return
    block(c, w, s - 0.46, s + 0.46, 33.72, 34.12, 0.1, LIGHT)
    for (const u of [-0.3, -0.1, 0.1, 0.3]) disc(ctx.plaster, w, { s: s + u, y: 33.92, r: 0.09, inner: 0.045, d: 0.11, colour: GREY, parts: 10 })
  })
}

/** Fills the upper corners of a window, and its head is then round. */
function arch({ ctx, near }, w, x, width, top) {
  const r = width / 2
  const at = (a) => [Math.cos(a) * r, top - r + Math.sin(a) * r]
  ctx.plaster.surface = 0
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) {
    const [p, q] = [at((i * Math.PI) / 10), at(((i + 1) * Math.PI) / 10)]
    ctx.plaster.poly([p, q, [r, top]].map(([s, y]) => w.at(x + k * s, y, near ? -0.01 : 0.035)), [w.n[0], 0, w.n[1]], GREY)
  }
}

/** Rails and a panel of a wooden shop door. */
function leaf({ ctx, near }, w, x, width, y, h) {
  if (!near) return
  const put = (a, b, p, q) => ctx.wood.box(w, x + a, x + b, p, q, GLASS + 0.01, GLASS + 0.09, WOOD)
  put(-width / 2 + 0.07, width / 2 - 0.07, y + 0.08, y + 0.52)
  put(-width / 2 + 0.07, width / 2 - 0.07, y + 1.14, y + 1.22)
  put(-width / 2 + 0.07, width / 2 - 0.07, y + 1.32, y + 1.4)
  ctx.metal.box(w, x - width / 2 + 0.06, x - width / 2 + 0.1, y + 1.02, y + 1.22, GLASS + 0.09, GLASS + 0.15, TIN)
}

/** The ground floor. `shops` are [middle, width, kind], and a width below 0.9 m is a door. */
function shopFloor(c, w, x0, x1, shops, level = 0.85) {
  const openings = shops.map(([x, wide, kind]) => (wide < 0.9 ? { x, w: wide, y: Y.sill, h: 2.3, behind: [kind], light: level } : { x, w: wide, y: 21.05, h: 2, behind: [kind], light: level }))
  wall(c, w, x0, x1, FOOT, Y.shops, openings, { frame: WOOD, panes: 'one' })
  for (const o of openings) {
    if (o.w < 0.9) {
      leaf(c, w, o.x, o.w, o.y, o.h)
      if (c.near) block(c, w, o.x - 0.65, o.x + 0.65, FOOT, Y.sill, 0.35, STONE)
    } else if (c.near) c.ctx.metal.box(w, o.x - o.w / 2 - 0.05, o.x + o.w / 2 + 0.05, o.y - 0.06, o.y, 0, 0.1, TIN, { topColour: SNOW })
    c.lamp(w, o.x, 1, o.w < 1 ? 0 : 6, 5, 22)
  }
}

/** The part with the stairs stands back, and its roof is higher. */
function stairs(c) {
  const { ctx, near } = c
  STAIRS.forEach((w, k) => {
    const middle = k === 2
    const strip = middle ? [[24.3, 1.4], [26.1, 1.35], [27.6, 1.5], [29.5, 1.4], [31, 1.5]].map(([y, h]) => ({ x: 1.13, w: 0.95, y, h, light: 0.55, behind: ['empty'] })) : []
    if (middle) strip.push({ x: 1.13, w: 0.95, y: 32.8, h: 2.35, light: 0.55, behind: ['empty'] })
    wall(c, w, 0, w.length, Y.shops, Y.cap - 0.35, strip, { panes: 'cross' })
    if (middle) {
      arch(c, w, 1.13, 0.95, 35.15)
      wall(c, w, 0, w.length, FOOT, Y.shops, [{ x: 1.13, w: 1.4, y: Y.sill, h: 2.3, behind: ['empty'], light: 0.6 }], { frame: WOOD, panes: 'pair' })
      for (const s of [0.78, 1.48]) leaf(c, w, s, 0.7, Y.sill, 2.3)
    } else wall(c, w, 0, w.length, FOOT, Y.shops, [])
  })
  const f = FRONT
  block(c, f, 12.2, 14.4, FOOT, Y.sill, 0.3, STONE)
  // Brass plates of the offices are on both sides of the door.
  for (const [s, y, h] of near ? [[12.36, 21.9, 0.5], [14.2, 22.2, 0.16], [14.2, 21.95, 0.18], [14.2, 21.72, 0.16], [14.2, 21.46, 0.2]] : []) ctx.metal.box(f, s - 0.14, s + 0.14, y, y + h, -0.55, -0.52, rgb('#a5803e'))
  // The roof over the door, in three steps.
  for (const [k, y] of [[0, 23.42], [1, 23.52], [2, 23.62]]) ctx.plaster.box(f, 11.7 + (2 - k) * 0.06, 16.3 - (2 - k) * 0.06, y, y + 0.1, -0.54, 0.9 + k * 0.06, LIGHT, { topColour: SNOW })
  ctx.metal.box(f, 11.64, 16.36, 23.72, 23.76, -0.54, 1.05, TIN, { topColour: SNOW })
  c.lamp(f, DOOR, 0.6, 9, 6, 23.1)
  ctx.glow.box(f, 12.3, 12.46, 23, 23.2, -0.5, -0.36, [2.2, 1.6, 0.9])
  // Higher roof, with walls on its three other sides.
  for (const [a, b] of [[[11, -0.6], [11, -3]], [[11, -3], [15.6, -3]], [[15.6, -3], [15.6, -0.6]], [[11, -0.6], [12.15, -0.6]], [[14.4, -0.6], [15.6, -0.6]]].map((pair) => pair.map(([s, d]) => { const [x, , z] = f.at(s, 0, d); return [x, z] }))) {
    const w = leftToRight(...([a, b]))
    ctx.plaster.box(w, 0, w.length, Y.eaves, Y.cap - 0.1, -0.05, 0.05, GREY, { back: true })
  }
  ctx.metal.box(f, 10.7, 15.9, Y.cap - 0.35, Y.cap, -3.3, 0.1, LIGHT, { back: true, topColour: SNOW })
}

/** The round corner with three windows in each storey, and its own roof. */
function corner(c) {
  const { ctx, near } = c
  strips().forEach((w, k) => {
    const L = w.length
    const open = k % 2 === 1
    const door = k === 3
    wall(c, w, 0, L, Y.shops, Y.cap - 0.3, open ? [...TALL.map(([y, h]) => ({ x: L / 2, w: 0.82, y, h })), { x: L / 2, w: 0.7, y: 34.85, h: 0.95 }] : [], { panes: 'one' })
    if (open) arch(c, w, L / 2, 0.7, 35.8)
    if (!open) wall(c, w, 0, L, FOOT, Y.shops, [])
    else shopFloor(c, w, 0, L, [[L / 2, door ? 0.84 : 0.92, 'restaurant']])
    bands(c, w, 0, L, false)
    for (const y of near ? [27.15, 30.7] : []) block(c, w, 0, L, y, y + 0.4, 0.1)
    block(c, w, 0, L, 36.75, Y.cap - 0.3, 0.1)
  })
  // The roof goes on behind the corner as the rest of a circle.
  const edge = Array.from({ length: 9 }, (_, k) => bend(k / 8, 0.5))
  const back = [[0.5, -2.6], [2.4, -3.4], [4, -2.9]].map(([s, d]) => { const [x, , z] = FRONT.at(s, 0, d); return [x, z] })
  const ring = [...edge, [FRONT.at(1.2, 0, 0.1)[0], FRONT.at(1.2, 0, 0.1)[2]], ...back.reverse().slice(0, 2), [RIIA.at(8.9, 0, 0.1)[0], RIIA.at(8.9, 0, 0.1)[2]]]
  ring.forEach((p, k) => {
    const w = leftToRight(p, ring[(k + 1) % ring.length])
    face(ctx.metal, w, 0, w.length, Y.cap - 0.3, Y.cap, LIGHT)
    if (k >= 8) face(ctx.plaster, w, 0, w.length, Y.eaves, Y.cap - 0.3, GREY)
  })
  ctx.snow.concave(ring.map(([x, z]) => [x, Y.cap, z]), [0, 1, 0], SNOW)
  ctx.plaster.concave(ring.map(([x, z]) => [x, Y.cap - 0.3, z]), [0, -1, 0], GREY)
}

/** The narrow roof over the café goes around the corner. */
function awning(c) {
  const { ctx } = c
  const at = (w, s, d) => { const [x, , z] = w.at(s, 0, d); return [x, z] }
  const inner = [at(RIIA, 2.9, 0), ...Array.from({ length: 9 }, (_, k) => bend(k / 8)), at(FRONT, 0.75, 0)]
  const outer = [at(RIIA, 2.9, 0.95), ...Array.from({ length: 9 }, (_, k) => bend(k / 8, 0.95)), at(FRONT, 0.75, 0.95)]
  const [LOW, HIGH_] = [23.22, 23.52]
  outer.slice(1).forEach((q, k) => {
    const p = outer[k]
    const w = leftToRight(p, q)
    face(ctx.metal, w, 0, w.length, LOW, HIGH_, DARK)
    for (const [builder, y, n, colour] of [[ctx.snow, HIGH_, 1, SNOW], [ctx.metal, LOW, -1, DARK]]) builder.poly([p, q, inner[k + 1], inner[k]].map(([x, z]) => [x, y, z]), [0, n, 0], colour)
  })
  for (const [a, b] of [[inner[0], outer[0]], [outer.at(-1), inner.at(-1)]]) {
    const w = leftToRight(a, b)
    face(ctx.metal, w, 0, w.length, LOW, HIGH_, DARK)
  }
  aroundCorner(c, 'Armeenia ja Gruusia Köök', { from: 0.04, to: 0.86, y: 23.29, height: 0.17, d: 0.95 })
}

/** Plain walls to the yard, and a flat roof with a low ridge. */
function rest(c) {
  const { ctx } = c
  RING.slice(1, 7).forEach((p, i) => {
    const w = leftToRight(p, RING[i + 2])
    const windows = i === 3 ? [2.4, 5.8, 9.2, 12.6, 16] : i === 5 ? [3, 7] : []
    wall(c, w, 0, w.length, FOOT, Y.eaves, windows.flatMap((x) => [21.8, ...ROWS].map((y) => ({ x, w: 1.4, y, h: HIGH }))))
    ctx.metal.box(w, 0, w.length, Y.eaves, Y.eaves + 0.14, -0.3, 0.2, TIN, { back: true, topColour: SNOW })
  })
  const T = Y.eaves + 0.1
  const [a, b, , , e, f, g, h] = RING
  const [r1, r2, r3] = [[-158.8, 748], [-149.6, 766.6], [-155, 775.4]]
  const [edge] = [bend(0)]
  const up = ([x, z], y = T) => [x, y, z]
  const low = 37.35
  const roof = (...points) => ctx.snow.poly(points, [0, 1, 0], SNOW)
  roof(up(a), up(b), up(r1, low))
  roof(up(a), up(r1, low), up(r2, low))
  roof(up(b), up(RING[2]), up(r1, low))
  roof(up(RING[2]), up(RING[3]), up(r1, low))
  roof(up(RING[3]), up(e), up(r1, low))
  roof(up(e), up(f), up(r2, low))
  roof(up(e), up(r2, low), up(r1, low))
  roof(up(f), up(g), up(r3, low))
  roof(up(f), up(r3, low), up(r2, low))
  roof(up(g), up(h), up(r3, low))
  roof(up(h), up(edge), up(r2, low))
  roof(up(h), up(r2, low), up(r3, low))
  roof(up(edge), up(a), up(r2, low))
}

export function build(ctx, site) {
  const c = {
    ctx, near: !site.far, random: rng(site.id),
    lamp(w, s, d, power, reach, y) {
      const [x, , z] = w.at(s, 0, d)
      if (power) ctx.field.add(x, y, z, '#ffd9a0', power, reach)
    },
  }
  for (const [x0, x1, axes] of BLOCKS) storeys(c, FRONT, x0, x1, axes)
  shopFloor(c, FRONT, 0, 11.55, [[1.75, 2.05, 'restaurant'], [3.82, 0.85, 'restaurant'], [5.9, 2.1, 'beauty'], [7.95, 0.8, 'beauty'], [10, 2.1, 'beauty']])
  shopFloor(c, FRONT, 15, FRONT.length, [[17.5, 2, 'gifts'], [19.5, 0.76, 'gifts'], [21.1, 0.76, 'gifts'], [23.2, 2, 'gifts'], [25.35, 0.72, 'gifts'], [27.4, 2, 'gifts']])
  storeys(c, RIIA, 0, RIIA.length, [1.6, 3.95, 6.35, 8.7])
  shopFloor(c, RIIA, 0, RIIA.length, [[1.4, 1.3, 'restaurant'], [4.6, 1.5, 'restaurant'], [6.45, 0.85, 'restaurant'], [8.6, 1.75, 'restaurant']])
  stairs(c)
  corner(c)
  awning(c)
  rest(c)

  boards(c, FRONT)
  smile(c, FRONT, 1.75, 21.05, 1.9, { d: GLASS + 0.03 })
  smile(c, RIIA, 8.6, 21.05, 1.6, { d: GLASS + 0.03 })
  for (const s of [1.4, 4.6]) smile(c, RIIA, s, 21.05, 1.2, { food: false, d: GLASS + 0.03 })
  if (c.near) {
    streetPlate(ctx, FRONT, 'Riia 15b', 0.45, 22.95)
    for (const [w, s] of [[FRONT, 0.08], [FRONT, FRONT.length - 0.12], [RIIA, 0.12], [RIIA, RIIA.length - 0.1]]) ctx.metal.box(w, s - 0.05, s + 0.05, 20.9, Y.eaves, 0.12, 0.22, TIN, { back: true })
  }
  ctx.colliders.push({ ring: [...RING, ...[0.25, 0.5, 0.75].map((t) => bend(t))] })
}
