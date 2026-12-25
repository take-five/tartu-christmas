import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { inSteps } from '../../render/loading.js'
import { drawFurniture } from '../furniture.js'
import { drawEscalator } from './escalator.js'
import { bar, rectangle, sheet, sideFrame } from './frames.js'
import { spark, tuft } from './pieces.js'
import { drawShopFront } from './shopFront.js'
import { wayIn } from './storeys.js'
import { COVER } from './surfaces.js'

const [MARBLE, CEILING, STONE, SLAB, WOOD, NIGHT, WHITE] = ['#cdb28c', '#dcdad4', '#c9b394', '#2f8088', '#5b3420', '#0a0f1c', '#d8d8d4'].map(rgb)
const [RED, GOLD] = ['#b0282a', '#c9a24a'].map(rgb)
/** The railing of the upper floors, in metres. */
const RAIL = 1.1

/** Each side of an outline of [u, v], with the shop behind it. */
const sidesOf = (sides) => sides.map((side, i) => [side.from, sides[(i + 1) % sides.length].from, side])

/** The meshes of a hall, made in small steps, because all of them at once would stop the picture for a moment. */
export async function hallParts(room, floor) {
  const parts = { solid: new MeshBuilder({ surfaces: true }), glass: new MeshBuilder(), goods: new MeshBuilder({ windows: true }) }
  await inSteps(drawHall(parts, room, floor))
  return parts
}

/** A hall with shops around it: the floors, the ceilings, the shop fronts, the openings between the floors and the escalators. */
function* drawHall(parts, room, floor) {
  const { solid } = parts
  const { storeys, openings, escalators, top } = room.hall
  const holes = openings.map(rectangle)
  for (const [k, { y, sides }] of storeys.entries()) {
    const base = floor + y
    const ring = sides.map(({ from }) => from)
    const ceiling = base + room.height
    const last = k === storeys.length - 1
    solid.surface = COVER.marble
    sheet(solid, room, ring, k ? holes : [], base, 1, MARBLE)
    solid.surface = COVER.ceiling
    sheet(solid, room, ring, last ? holes.slice(0, 1) : holes, ceiling, -1, CEILING)
    solid.surface = COVER.plain
    for (const [a, b, side] of sidesOf(sides)) {
      const f = sideFrame(room, a, b, base)
      // The street front of the room is glass, and shell.js draws it.
      if (side.isStreet) drawStreetSide(solid, room, f)
      else drawShopFront(parts, f, side, room.height)
      yield
    }
    if (k) for (const opening of openings) {
      drawEdge(parts, room, opening, base, floor + storeys[k - 1].y + room.height, k)
      yield
    }
  }
  drawSkylight(solid, room, openings[0], floor + storeys.at(-1).y + room.height, floor + top)
  for (const e of escalators) drawEscalator(parts, room.stand(e.at, 180, floor + storeys[e.storey].y), e)
  for (const piece of room.furniture) {
    yield
    drawFurniture(solid, room, floor, [piece])
  }
}

/** The wall above and between the doors to the street, from the inside. */
function drawStreetSide(solid, room, f) {
  const { openings } = room
  const [first] = room.plan
  const holes = openings.map(({ sides, h }) => [...sides.map((s) => Math.abs(first[0] - room.frame.local(...s.in.at)[0])).sort((p, q) => p - q), h]).sort((p, q) => p[0] - q[0])
  // This side runs from the right to the left end of the plan.
  const at = holes.map(([a, b, h]) => [f.length - b, f.length - a, h]).sort((p, q) => p[0] - q[0])
  let s = 0
  const n = [f.n[0], 0, f.n[1]]
  const quad = (s0, s1, y0, y1) => s1 - s0 > 0.001 && solid.poly([f.at(s0, y0), f.at(s1, y0), f.at(s1, y1), f.at(s0, y1)], n, STONE)
  solid.surface = COVER.stucco
  for (const [a, b, h] of at) {
    quad(s, a, 0, room.height)
    quad(a, b, h, room.height)
    s = b
  }
  quad(s, f.length, 0, room.height)
  solid.surface = COVER.plain
}

/** The edge of an opening on an upper floor: the side of the floor, a railing of glass, and fir branches with lamps on it. */
function drawEdge({ solid, glass }, room, [u0, v0, u1, v1], base, ceiling, k) {
  const corners = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4]
    const f = sideFrame(room, a, b, base)
    solid.poly([f.at(0, ceiling - base), f.at(f.length, ceiling - base), f.at(f.length, 0), f.at(0, 0)], [f.n[0], 0, f.n[1]], SLAB)
    for (const [s0, s1] of freeParts(f.length, a[1] === b[1] ? wayIn(room, k, a[1]).map((way) => way.map((u) => Math.abs(u - a[0])).sort((p, q) => p - q)) : [])) {
      glass.poly([f.at(s0, 0.08, -0.06), f.at(s1, 0.08, -0.06), f.at(s1, RAIL - 0.06, -0.06), f.at(s0, RAIL - 0.06, -0.06)], [f.n[0], 0, f.n[1]], [1, 1, 1])
      solid.box(f, s0, s1, RAIL - 0.06, RAIL, -0.1, -0.02, WOOD, { back: true })
      solid.box(f, s0, s1, 0, 0.08, -0.09, -0.03, WHITE, { back: true })
      drawGarland(solid, f, s0, s1, RAIL - 0.12)
    }
  })
}

function freeParts(length, gaps) {
  if (!gaps.length) return [[0, length]]
  return [[0, gaps[0][0]], [gaps[0][1], length]].filter(([a, b]) => b - a > 0.1)
}

const lump = (builder, at, w, h, colour, parts = 6) => builder.add(new THREE.SphereGeometry(1, parts, 4).scale(w, h, w), new THREE.Matrix4().setPosition(...at), colour)

/** Fir branches that hang in bows, with small lamps and a red or golden ball between two bows. */
export function drawGarland(builder, f, s0, s1, y, d = 0.03) {
  const bows = Math.max(1, Math.round((s1 - s0) / 1.6))
  const count = bows * 20
  for (let n = 0; n <= count; n++) {
    const s = s0 + ((s1 - s0) * n) / count
    const sag = 0.24 * Math.sin((((n * bows) / count) % 1) * Math.PI)
    tuft(builder, f, [s, y - sag, d], n)
    if (n % 4 === 1) spark(builder, f, 0.014, [s, y - sag - 0.03, d + 0.07])
    if (n % 20 === 0) lump(builder, f.at(s, y - 0.1, d + 0.03), 0.075, 0.075, (n / 20) % 2 ? RED : GOLD, 8)
  }
}

/** A roof of glass with two slopes over the opening, and the night behind it. */
function drawSkylight(solid, room, [u0, v0, u1, v1], y, ridge) {
  const at = (u, v, h) => {
    const [x, z] = room.frame.at(u, v)
    return [x, h, z]
  }
  const middle = (u0 + u1) / 2
  const { right, into } = room.frame
  const eaves = y + 0.5
  for (const [u, side] of [[u0, 1], [u1, -1]]) {
    const n = [right[0] * side * 0.4, -0.9, right[1] * side * 0.4]
    solid.poly([at(u, v0, eaves), at(u, v1, eaves), at(middle, v1, ridge), at(middle, v0, ridge)], n, NIGHT)
    solid.poly([at(u, v0, y), at(u, v1, y), at(u, v1, eaves), at(u, v0, eaves)], [right[0] * side, 0, right[1] * side], WHITE)
    const f = { r: into, n: right, at: (s, h, d) => at(d, s, h) }
    for (let k = 0; k <= 5; k++) {
      const v = v0 + 0.04 + ((v1 - v0 - 0.08) * k) / 5
      bar(solid, f, v - 0.04, v + 0.04, [[u, eaves], [middle, ridge]], -0.1, -0.01, WHITE)
    }
  }
  for (const [v, side] of [[v0, 1], [v1, -1]]) {
    solid.poly([at(u0, v, y), at(u1, v, y), at(u1, v, eaves), at(middle, v, ridge), at(u0, v, eaves)], [into[0] * side, 0, into[1] * side], WHITE)
  }
}
