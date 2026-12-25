import * as THREE from 'three'
import { wallOf } from '../city/facade.js'
import { floodlight } from '../city/fronts/parts.js'
import { rgb } from '../geo/MeshBuilder.js'
import { courtWalls, measuredRoof, wallTop } from '../geo/measuredRoof.js'
import { area, edge, inside, offset, simplify } from '../geo/polygon.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { holesOf, splitAt, topsBetween } from '../passages/cut.js'
import { addPassage, measuredPassages } from '../passages/passages.js'
import { rng } from '../random.js'
import { FACADES } from './facades.js'

const SNOW = rgb('#c9d2e0')
const PLINTH = rgb('#6d6a64')
const SEAM = rgb('#6f6c66')
const DARK = rgb('#3a3632')
const DOORS = ['#5a3522', '#33463d', '#4a2a22', '#3a4350'].map(rgb)
/** Red roofs are clay tiles. */
const tiled = ([r, g]) => r > 2 * g
const LOWEST_WALL = 2.1
/** A shop on a smaller plan than this has offices or flats above it when it is high. A supermarket is wider. In square metres. */
const HALL = 1000
/** Height of the ground floor of a shop with storeys above it. */
const SHOP_FLOOR = 4.5
const FLOOR_ABOVE = 3.5
const UPSTAIRS = { w: 1.8, h: 1.7, sill: 0.85 }
/** Layers in front of a wall, in metres. Near layers can be thin. From afar the depth buffer needs more distance. */
const GAP = { near: 0.02, far: 0.06 }

/** The number of storeys of a wall up to `eave` metres, the height of the lowest one and of each other one. `area` is the plan of the house. */
export function storeysOf(look, eave, area) {
  const above = Math.round((eave - SHOP_FLOOR) / FLOOR_ABOVE)
  if (look.shop && area < HALL && above > 0) return { floors: 1 + above, ground: SHOP_FLOOR, upper: (eave - SHOP_FLOOR) / above }
  if (look.one) return { floors: 1, ground: eave, upper: 0 }
  const floors = Math.max(1, Math.round(eave / look.storey))
  return { floors, ground: eave / floors, upper: eave / floors }
}

/** True where a neighbour covers most of a wall. */
function isShared(ring, i, others) {
  const { a, b, normal } = edge(ring, i)
  return [0.2, 0.5, 0.8].filter((t) => {
    const [x, z] = [a[0] + (b[0] - a[0]) * t + normal[0] * 0.6, a[1] + (b[1] - a[1]) * t + normal[1] * 0.6]
    return others.some((o) => inside(o.ring, x, z))
  }).length > 1
}

const quad = (wall, s0, s1, y0, y1, d) => [wall.at(s0, y0, d), wall.at(s1, y0, d), wall.at(s1, y1, d), wall.at(s0, y1, d)]
const GLASS = [[1, 0], [0, 0], [0, 1], [1, 1]]

/** Half the width of a gate and of a door with its frame, and the wall that stays between them and a passage. */
const [GATE, DOOR, BESIDE] = [1.7, 0.75, 0.3]

/**
 * A building of the town, with the base at height 0. It has the measured outline, height and roof, and a facade
 * of flat layers: a window costs 2 to 6 triangles, and in the centre it costs over 100.
 * Lights and random choices are equal for near and far.
 */
export function addHouse(ctx, { id, type, height, step = 0, ring: outline, roof: measured, passages: planned }, { others, near, ground }) {
  const plain = simplify(outline, 0.15)
  if (plain.length < 3) return
  const ring = offset(plain, step)
  const random = rng(id)
  const look = FACADES[type]
  const colour = random.pick(look.walls)
  const accent = look.accents ? random.pick(look.accents) : colour
  const paint = { colour, accent, trim: random.pick(look.trim), roof: random.pick(look.roofs), door: random.pick(DOORS), step }
  const gap = near ? GAP.near : GAP.far
  const skin = surfaceValue(SURFACE[look.skin], random())
  const walls = ring.map((_, i) => wallOf(ring, i))
  const roof = measured && measuredRoof(measured())
  const longest = Math.max(...walls.map((w) => w.length))
  const neighbours = others.filter((o) => o.id !== id)
  const plan = Math.abs(area(ring))

  const topsOf = (wall) => (roof ? wallTop(roof, wall) : [{ s0: 0, s1: wall.length, y0: height, y1: height }])
  const passages = measuredPassages(planned, ring, ground, (i) => Math.min(...topsOf(walls[i]).flatMap((t) => [t.y0, t.y1])))
  for (const passage of passages) addPassage(ctx, passage, { ground, colour, near })

  walls.forEach((wall, i) => {
    if (wall.length < 0.05) return
    const out = [wall.n[0], 0, wall.n[1]]
    const tops = topsOf(wall)
    const holes = holesOf(wall, i, passages)
    for (const { s0, s1, y0, y1, from } of withHoles(tops, wall.length, holes)) {
      const corners = [wall.at(s0, from), wall.at(s1, from), wall.at(s1, y1), wall.at(s0, y0)]
      ctx.plaster.surface = skin
      ctx.plaster.poly(corners, out, colour)
    }
    ctx.plaster.surface = surfaceValue(SURFACE.roughcast)
    for (const { s0, s1, hole } of splitAt(wall.length, holes)) if (!hole) plinth(ctx, wall, ground, s0, s1)
    const eave = tops.reduce((low, t) => Math.min(low, t.y0, t.y1), Infinity)
    if (roof && near) eaves(ctx, wall, tops, paint)
    const front = { wall, out, eave, plan, i, holes, long: wall.length > 0.7 * longest }
    if (look.blank) {
      if (front.long && eave > 1.9 && wall.length > 2.6 && !holes.length) gate(ctx, front, paint, gap, Math.min(2.6, wall.length - 0.6), Math.min(2.2, eave - 0.2))
      return
    }
    if (eave < LOWEST_WALL || wall.length < 1.8 || eave === Infinity || isShared(ring, i, neighbours)) return
    if (look.floodlights && wall.length > 9) floodlights(ctx, front)
    if (look.seams && near) seams(ctx, front, look)
    openings(ctx, front, look, paint, { near, gap, random, ground })
    if (roof && !look.one) atticWindow(ctx, front, tops, paint, { near, gap, random })
  })

  ctx.roof.surface = surfaceValue(tiled(paint.roof) ? ROOF.tile : ROOF.tin, random())
  if (!roof) flatRoof(ctx, ring, walls, height, paint, near)
  else {
    for (const { points, normal } of roof.faces) {
      // Faces of the measured roof can overlap in one plane.
      if (normal[1] > 0.985) ctx.snow.concave(points.map(([x, y, z]) => [x, y + 0.012, z]), normal, SNOW)
      else ctx.roof.concave(points, normal, paint.roof)
    }
    ctx.plaster.surface = skin
    for (const { points, normal } of [...roof.steps, ...courtWalls(roof, walls)]) ctx.plaster.concave(points, normal, colour)
    if (near && look.chimney) chimney(ctx, roof, id)
  }
}

/** The wall below each piece of its top edge. `from` is its lower end, which is higher above a passage. */
const withHoles = (tops, length, holes) => (holes.length
  ? splitAt(length, holes).flatMap(({ s0, s1, hole }) => topsBetween(tops, s0, s1).map((t) => ({ ...t, s0: t.s0 + s0, s1: t.s1 + s0, from: hole?.top ?? 0 })))
  : tops.map((t) => ({ ...t, from: 0 })))

/** Height of the ground in front of a wall, and at least the base of the house. */
function soilAt(wall, s, ground) {
  const [x, , z] = wall.at(s, 0, 0.3)
  return Math.max(0, ground(x, z))
}

/** Masonry from the base down to lower ground beside the wall. */
function plinth(ctx, wall, ground, s0, s1) {
  const low = Math.min(0, ...[0, 0.5, 1].map((t) => {
    const [x, , z] = wall.at(s0 + t * (s1 - s0), 0, 0.2)
    return ground(x, z)
  }))
  ctx.plaster.poly(quad(wall, s0, s1, low - 0.4, low < -0.02 ? 0.02 : 0, 0.03), [wall.n[0], 0, wall.n[1]], PLINTH)
}

function eaves(ctx, wall, tops, { trim, step }) {
  for (const { s0, s1, y0, y1 } of tops) {
    if (Math.abs(y1 - y0) > 0.15 || y0 < 1.8 || s1 - s0 < 0.6) continue
    const y = Math.min(y0, y1)
    ctx.plaster.box(wall, s0 - 0.25, s1 + 0.25, y - 0.2 - step, y + 0.02, -0.1, 0.35, trim, { topColour: SNOW })
  }
}

function flatRoof(ctx, ring, walls, height, { trim, step }, near) {
  ctx.snow.concave(ring.map(([x, z]) => [x, height + step, z]), [0, 1, 0], SNOW)
  if (!near) return
  for (const wall of walls) if (wall.length > 0.6) ctx.plaster.box(wall, -0.05, wall.length + 0.05, height - 0.18 - step, height + 0.12, -0.25, 0.06, trim, { back: true, topColour: SNOW })
}

function gate(ctx, { wall, out }, { door }, gap, w, h) {
  const s = wall.length / 2
  ctx.wood.poly(quad(wall, s - w / 2, s + w / 2, 0.05, h, gap), out, door)
}

/** Lamps on the long walls of shops and stores. The map has almost no lamps on their car parks. */
function floodlights(ctx, { wall, eave }) {
  const count = Math.max(1, Math.round(wall.length / 26))
  const y = Math.min(eave - 0.4, 5.5)
  for (let k = 0; k < count; k++) {
    const s = ((k + 0.5) * wall.length) / count
    floodlight(ctx, wall, s, y)
  }
}

/** Dark joints between the concrete panels. */
function seams(ctx, { wall, out, eave }, { bay, storey }) {
  const [rows, columns] = [Math.round(eave / storey), Math.max(1, Math.round(wall.length / bay))]
  for (let k = 1; k < rows; k++) ctx.plaster.poly(quad(wall, 0, wall.length, (k * eave) / rows - 0.02, (k * eave) / rows + 0.02, 0.008), out, SEAM)
  for (let k = 1; k < columns; k++) ctx.plaster.poly(quad(wall, (k * wall.length) / columns - 0.02, (k * wall.length) / columns + 0.02, 0, eave, 0.008), out, SEAM)
}

function openings(ctx, { wall, out, eave, plan, long, holes }, look, paint, { near, gap, random, ground }) {
  const { floors, ground: lowest, upper } = storeysOf(look, eave, plan)
  const bays = Math.max(1, Math.round(wall.length / look.bay))
  const step = wall.length / bays
  const shift = Math.floor(random() * 3)
  const seed = random()
  const entry = look.entries ? Math.max(3, Math.round(look.entries / step)) : Infinity
  const front = long || wall.length > 20
  for (let k = 0; k < bays; k++) {
    const s = (k + 0.5) * step
    const isDoor = long && (entry < Infinity ? k % entry === Math.floor(entry / 2) : k === Math.floor(seed * bays))
    const isGate = look.gates && long && k % 4 === shift
    const loggia = look.loggias && long && floors > 2 && !isDoor && (k + shift) % 3 === 0
    for (let floor = 0; floor < floors; floor++) {
      // The ground can be higher here than at the base of the house. A shop has its glass above it.
      const lift = look.shop && floor === 0 ? soilAt(wall, s, ground) : 0
      const storey = floor ? upper : lowest
      // The glass of a shop is higher and wider than the windows above it.
      const size = look.shop && floor ? UPSTAIRS : look
      const y = (floor && lowest + (floor - 1) * upper) + lift + Math.min(size.sill, storey * 0.4)
      const h = Math.min(size.h, storey * 0.72, (floor < floors - 1 ? lowest + floor * upper : eave) - y - 0.25)
      const w = Math.min(size.w, step * 0.72)
      const light = random() < look.lit ? random.range(0.35, 1) : 0.015
      // The window material shows goods behind the glass when the light is below 0.
      const on = look.shop && floor === 0 ? -light : light
      const half = floor ? w / 2 : isGate ? GATE : isDoor ? DOOR : w / 2
      if (h < 0.4 || holes.some((o) => y < o.top + 0.1 && s + half + BESIDE > o.s0 && s - half - BESIDE < o.s1)) continue
      if (floor === 0) {
        const soil = soilAt(wall, s, ground)
        if (soil > y - 0.1) continue
        if (isGate) {
          ctx.paint.poly(quad(wall, s - GATE, s + GATE, soil, Math.min(eave - 0.3, 3.6), gap), out, DARK)
          continue
        }
        if (isDoor) {
          ctx.paint.poly(quad(wall, s - DOOR, s + DOOR, soil, soil + 2.3, gap), out, paint.trim)
          ctx.wood.poly(quad(wall, s - 0.62, s + 0.62, soil, soil + 2.18, gap * 2), out, paint.door)
          if (near && floors > 2) ctx.plaster.box(wall, s - 1.3, s + 1.3, soil + 2.5, soil + 2.66, 0, 1.3, paint.trim, { topColour: SNOW })
          if (floors > 2) ctx.field.add(...wall.at(s, soil + 2.3, 0.9), '#ffd9a0', 7, 7)
          continue
        }
        if (look.shop && !front) continue
      }
      const pane = near ? gap * 2 : gap
      if (near) ctx.paint.poly(quad(wall, s - w / 2 - (look.frame ?? 0.07), s + w / 2 + (look.frame ?? 0.07), y - (look.frame ?? 0.07), y + h + (look.frame ?? 0.07), gap), out, paint.trim)
      ctx.window.poly(quad(wall, s - w / 2, s + w / 2, y, y + h, pane), out, [1, 1, 1], GLASS, [w, h, random(), on])
      if (near) {
        ctx.paint.poly(quad(wall, s - 0.035, s + 0.035, y, y + h, gap * 3), out, paint.trim)
        ctx.snow.poly([wall.at(s - w / 2 - 0.1, y - 0.03, 0.14), wall.at(s + w / 2 + 0.1, y - 0.03, 0.14), wall.at(s + w / 2 + 0.1, y, 0), wall.at(s - w / 2 - 0.1, y, 0)], [0, 1, 0], SNOW)
      }
      if (loggia && floor) balcony(ctx, wall, s, step, y - look.sill, paint.accent, near)
      if (look.shop && light > 0.5 && k % 3 === 1) ctx.field.add(...wall.at(s, 1.6, 1.5), '#ffe2b8', 5, 9)
    }
  }
  if (look.shop && front && eave > 3.4) {
    const [a, b] = [wall.length * 0.38, wall.length * 0.62]
    // The name stands above the glass, so below the windows of the next storey.
    const top = floors > 1 ? lowest : eave
    ctx.paint.box(wall, a, Math.min(b, a + 9), top - 1.2, top - 0.25, 0, 0.27, paint.accent)
  }
}

/** One window under the ridge of a gable that is high enough. */
function atticWindow(ctx, { wall, out, eave }, tops, { trim }, { near, gap, random }) {
  const ridge = tops.reduce((best, { s0, s1, y0, y1 }) => (Math.max(y0, y1) > best.y ? { y: Math.max(y0, y1), s: y0 > y1 ? s0 : s1 } : best), { y: 0 })
  if (ridge.y - eave < 2.4) return
  const [s, y, on] = [ridge.s, eave + 0.35, random() < 0.35 ? 0.6 : 0.015]
  if (s < 0.8 || s > wall.length - 0.8) return
  if (near) ctx.paint.poly(quad(wall, s - 0.57, s + 0.57, y - 0.12, y + 1.27, gap), out, trim)
  ctx.window.poly(quad(wall, s - 0.45, s + 0.45, y, y + 1.15, near ? gap * 2 : gap), out, [1, 1, 1], GLASS, [0.9, 1.15, random(), on])
}

function balcony(ctx, wall, s, step, y, colour, near) {
  const w = Math.min(step * 0.46, 1.6)
  if (near) ctx.plaster.box(wall, s - w, s + w, y - 0.05, y + 0.98, 0, 1.05, colour, { topColour: SNOW })
  else ctx.plaster.poly(quad(wall, s - w, s + w, y, y + 0.98, 0.5), [wall.n[0], 0, wall.n[1]], colour)
}

function chimney(ctx, roof, id) {
  const steep = roof.faces.filter(({ normal }) => normal[1] < 0.95)
  if (!steep.length) return
  const { ring } = steep[id % steep.length]
  const [x, z] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  const y = roof.height(x, z)
  if (y === null) return
  ctx.plaster.surface = surfaceValue(SURFACE.brick)
  const m = new THREE.Matrix4().setPosition(x, y + 0.7, z)
  ctx.plaster.add(new THREE.BoxGeometry(0.75, 2.2, 0.6), m, rgb('#8f5340'))
  ctx.snow.add(new THREE.BoxGeometry(0.85, 0.12, 0.7), m.clone().setPosition(x, y + 1.85, z), SNOW)
}
