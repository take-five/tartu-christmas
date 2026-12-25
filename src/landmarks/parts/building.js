import { OFFICE } from '../../city/facade/glass.js'
import { shopSeed } from '../../city/facade/shopKinds.js'
import * as THREE from 'three'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { edge, offset } from '../../geo/polygon.js'
import { SNOW } from '../../city/building.js'

const FRAME = rgb('#3a4046')
const SKY_GLASS = rgb('#6c8496')
/** Light of the evening sky in a glass front. The lamps of the street do not reach high walls. */
export const EVENING = [0.035, 0.075, 0.17]

/** Highest and lowest ground along the footprint. */
export function footing(site, ring = site.ring) {
  const levels = ring.map(([x, z]) => site.ground(x, z))
  return { base: Math.max(...levels), low: Math.min(...levels) }
}

/** Frame of the footprint edge that starts at `ring[index]`. d is positive outside the building. */
export function frontFrame(ring, index) {
  const e = edge(ring, index)
  return { ...wallFrame(e.a, e.dir, e.normal), length: e.length }
}

/** Rectangle in a front frame. `p0` and `p1` are depths behind the front. */
export const rectangle = (frame, s0, s1, p0, p1) => [[s0, -p0], [s1, -p0], [s1, -p1], [s0, -p1]].map(([s, d]) => {
  const [x, , z] = frame.at(s, 0, d)
  return [x, z]
})

export function flat(builder, ring, y, colour) {
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))
  builder.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0), colour)
}

/** Flat roof with snow and a low parapet. */
export function flatRoof(ctx, ring, y, colour, { rim = 0.35, over = 0.12 } = {}) {
  const [outer, inner] = [offset(ring, over), offset(ring, -0.25)]
  flat(ctx.snow, inner, y + rim * 0.55, SNOW)
  ring.forEach((_, i) => {
    const j = (i + 1) % ring.length
    const { normal: n, length } = edge(ring, i)
    if (length < 0.05) return
    const p = (r, k, h) => [r[k][0], h, r[k][1]]
    ctx.plaster.poly([p(outer, i, y - 0.15), p(outer, j, y - 0.15), p(outer, j, y + rim), p(outer, i, y + rim)], [n[0], 0, n[1]], colour)
    ctx.snow.poly([p(outer, i, y + rim), p(outer, j, y + rim), p(inner, j, y + rim), p(inner, i, y + rim)], [0, 1, 0], SNOW)
    ctx.plaster.poly([p(outer, i, y - 0.15), p(outer, j, y - 0.15), p(ring, j, y - 0.15), p(ring, i, y - 0.15)], [0, -1, 0], colour)
  })
}

export const face = (builder, wall, s0, s1, y0, y1, colour, d = 0) => builder.poly([wall.at(s0, y0, d), wall.at(s1, y0, d), wall.at(s1, y1, d), wall.at(s0, y1, d)], [wall.n[0], 0, wall.n[1]], colour)

export function pane(ctx, wall, s0, s1, y0, y1, seed, level, d = 0) {
  ctx.window.poly([wall.at(s0, y0, d), wall.at(s1, y0, d), wall.at(s1, y1, d), wall.at(s0, y1, d)], [wall.n[0], 0, wall.n[1]], [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [s1 - s0, y1 - y0, seed, level])
}

/**
 * The window shader hangs curtains and Christmas stars for most seeds. Offices and shops need one of the others.
 * An open hall also has no book shelves and no red walls.
 */
export function plainSeed(random, shelves) {
  for (;;) {
    const seed = (Math.floor(random() * 23) + 0.84 + random() * 0.14) / 23
    if ((seed * 131) % 1 > 0.62 && (shelves || ((seed * 29) % 1 > 0.66 && (seed * 37) % 1 < 0.78))) return seed
  }
}

/** The seed of an office or of one of several kinds of shops. `behind` is "office" or a list from city/facade/shopKinds.js. */
export const knownSeed = (behind, random) => (behind === 'office' ? OFFICE + random() : shopSeed(random.pick(behind), random()))

/** Rooms are several panes wide, so neighbouring panes are lit together. */
export function roomLights(count, { random, lit, levels = [0.35, 0.95], run = 4, drapes = true, shelves = true, behind }) {
  const out = []
  while (out.length < count) {
    const size = 1 + Math.floor(random() * run)
    const seed = behind ? knownSeed(behind, random) : drapes ? random() : plainSeed(random, shelves)
    const room = { seed, level: random() < lit ? random.range(...levels) : 0.012 }
    for (let k = 0; k < size && out.length < count; k++) out.push(room)
  }
  return out
}

/** Neighbouring panes of one room as one piece [room, first pane, end], because the pictures of a shop or an office go on behind the bars. */
export function joined(rooms) {
  const out = []
  rooms.forEach((room, k) => (k && rooms[k - 1] === room ? out.at(-1)[2]++ : out.push([room, k, k + 1])))
  return out
}

/** Glass curtain wall. `spandrel` is the part of each floor height that has opaque glass, which mirrors the sky. `sky` gives it a light of its own. `behind` is "office" or a list of kinds of shops. */
export function curtain(ctx, wall, { s0 = 0, s1 = wall.length, y0, y1, bay = 1.5, floors, spandrel = 0.3, random, lit = 0.35, levels, run, colour = FRAME, far, d = 0, drapes = false, shelves = true, sky, behind }) {
  const bays = Math.max(1, Math.round((s1 - s0) / bay))
  const [w, h] = [(s1 - s0) / bays, (y1 - y0) / floors]
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * h
    const rooms = roomLights(bays, { random, lit, levels, run, drapes, shelves, behind })
    if (spandrel) face(sky ? ctx.glow : ctx.metal, wall, s0, s1, y, y + h * spandrel, sky ?? SKY_GLASS, d)
    const pieces = behind ? joined(rooms) : rooms.map((room, k) => [room, k, k + 1])
    for (const [room, from, to] of pieces) pane(ctx, wall, s0 + from * w, s0 + to * w, y + h * spandrel, y + h, room.seed, room.level, d)
    if (far) continue
    ctx.metal.box(wall, s0, s1, y - 0.05, y + 0.05, d, d + 0.07, colour)
    if (spandrel) ctx.metal.box(wall, s0, s1, y + h * spandrel - 0.03, y + h * spandrel + 0.03, d, d + 0.05, colour)
  }
  if (far) return
  for (let k = 0; k <= bays; k++) ctx.metal.box(wall, s0 + k * w - 0.03, s0 + k * w + 0.03, y0, y1, d, d + 0.08, colour)
}

/** Plain wall with a grid of windows. */
export function punched(ctx, wall, { s0 = 0, s1 = wall.length, y0, y1, floors, bay, width, height, sill, random, lit = 0.35, levels, run = 1, colour, frame = FRAME, far, skip = () => false }) {
  face(ctx.plaster, wall, s0, s1, y0, y1, colour)
  const bays = Math.floor((s1 - s0) / bay)
  if (bays < 1) return
  const step = (s1 - s0) / bays
  for (let f = 0; f < floors; f++) {
    const y = y0 + ((y1 - y0) * f) / floors + sill
    roomLights(bays, { random, lit, levels, run }).forEach(({ seed, level }, k) => {
      if (skip(f, k, bays)) return
      const a = s0 + (k + 0.5) * step - width / 2
      pane(ctx, wall, a, a + width, y, y + height, seed, level, 0.02)
      if (far) return
      const bar = (p, q, u, v, d = 0.09) => ctx.paint.box(wall, p, q, u, v, 0, d, frame)
      bar(a - 0.06, a + 0.02, y, y + height)
      bar(a + width - 0.02, a + width + 0.06, y, y + height)
      bar(a - 0.06, a + width + 0.06, y + height, y + height + 0.07)
      ctx.snow.box(wall, a - 0.08, a + width + 0.08, y - 0.07, y, 0, 0.16, SNOW)
    })
  }
}

/** Plain lit blocks that stand where a sign has letters. */
export function sign(ctx, wall, { s, y, height, count, gap = 0.35, glow, d = 0.2, breakAt = -1 }) {
  const w = height * 0.72
  const total = count * w + (count - 1) * gap + (breakAt > 0 ? w : 0)
  let at = s - total / 2
  for (let k = 0; k < count; k++) {
    if (k === breakAt) at += w
    ctx.glow.box(wall, at, at + w, y, y + height, d, d + 0.12, glow, { back: true })
    at += w + gap
  }
}

export const columnAt = (builder, [x, y, z], top, radius, colour, sides = 10) => builder.add(new THREE.CylinderGeometry(radius, radius, top - y, sides, 1, true), new THREE.Matrix4().makeTranslation(x, (y + top) / 2, z), colour)
