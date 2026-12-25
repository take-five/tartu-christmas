import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { inside } from '../../geo/polygon.js'
import { inSteps } from '../../render/loading.js'
import { drawFurniture } from '../furniture.js'
import { drawEscalator, drawStairs } from './escalator.js'
import { bar, sheet, sideFrame } from './frames.js'
import { looksOf } from './looks.js'
import './kvartalPieces.js'
import './taskuPieces.js'
import './pubPieces.js'
import './spaPieces.js'
import './eedenPieces.js'
import { spark, tuft } from './pieces.js'
import { drawShopFront } from './shopFront.js'
import { heightOn, holesAbove, holesIn, outlinesOf, railParts, ringOf, riseAt, skylightOf, waysIn } from './storeys.js'
import { COVER } from './surfaces.js'
import { drawConcreteEdge, drawNightGlass, drawWireRail } from './taskuEdges.js'

const [NIGHT, WHITE] = ['#0a0f1c', '#d8d8d4'].map(rgb)
const [RED, GOLD] = ['#b0282a', '#c9a24a'].map(rgb)
/** The railing of the upper floors, in metres. */
const RAIL = 1.1

/** Each side of an outline of [u, v], with the shop behind it. */
const sidesOf = (sides) => sides.map((side, i) => [side.from, sides[(i + 1) % sides.length].from, side])

/**
 * The meshes of a hall, made in small steps, because all of them at once would stop the picture for a moment. Each part is
 * { from, to, solid, glass, goods } with the things that stand on the storeys `from` to `to`, so that the page can leave out
 * the storeys that nobody sees.
 */
export async function hallParts(room, floor) {
  const parts = new Map()
  const partOf = (from, to = from) => {
    const key = `${from} ${to}`
    if (!parts.has(key)) parts.set(key, { from, to, solid: new MeshBuilder({ surfaces: true }), glass: new MeshBuilder(), goods: new MeshBuilder({ windows: true }) })
    return parts.get(key)
  }
  await inSteps(drawHall(partOf, room, floor))
  return [...parts.values()]
}

/** A hall with shops around it: the floors, the ceilings, the shop fronts, the openings between the floors and the escalators. */
function* drawHall(partOf, room, floor) {
  const { hall } = room
  const { storeys, escalators, shafts = [], top } = hall
  const look = looksOf(hall)
  for (const [k, storey] of storeys.entries()) {
    const { y, height, flat, slopes = [], islands = [] } = storey
    const parts = partOf(k)
    const { solid } = parts
    const base = floor + y
    const outlines = outlinesOf(storey)
    const ceiling = base + height
    const blocks = islands.map(ringOf)
    const inFloor = holesIn(hall, k)
    solid.surface = look.floor.cover
    outlines.map(ringOf).forEach((ring, i) => sheet(solid, room, i ? ring : flat ?? ring, within(ring, [...inFloor, ...blocks]), base, 1, look.floor.colour))
    for (const slope of slopes) sheet(solid, room, slope.ring, [], (place) => base + heightOn(slope, place), 1, look.floor.colour)
    solid.surface = look.ceiling.cover
    const inCeiling = [...holesAbove(hall, k), ...shafts.filter((shaft) => shaft.storey === k).map(ringOfShaft), ...blocks]
    for (const ring of outlines.map(ringOf)) sheet(solid, room, ring, within(ring, inCeiling), ceiling, -1, look.ceiling.colour)
    solid.surface = COVER.plain
    for (const [a, b, side] of [...outlines, ...islands].flatMap(sidesOf)) {
      const up = slopes.length ? lowestAt(hall, k, a, b) : 0
      const f = sideFrame(room, a, b, base + up)
      // The street front of the room is glass, and shell.js draws it.
      if (side.isStreet) drawStreetSide(solid, room, f, y + up, height - up, look)
      else if (side.isNight) drawNightGlass(solid, f, height)
      else drawShopFront(parts, f, side, height - up, side.tone ? { ...look.front, wall: look.tones[side.tone] } : look.front)
      yield
    }
    for (const hole of inFloor) {
      drawEdge(parts, room, hole, base, floor + storeys[k - 1].y + storeys[k - 1].height, k, look)
      yield
    }
  }
  for (const shaft of shafts) {
    drawShaft(partOf(shaft.storey, shaft.storey + 1).solid, room, shaft, floor, look)
    yield
  }
  const roof = skylightOf(hall)
  const last = storeys.length - 1
  if (roof) drawSkylight(partOf(roof.storey).solid, room, roof, floor + storeys[roof.storey].y + storeys[roof.storey].height, floor + top)
  for (const e of escalators) (e.isStairs ? drawStairs : drawEscalator)(partOf(e.storey, e.storey + (e.rise > 0 ? 1 : 0)), room.stand(e.at, 180 + e.turn, floor + e.y), e, e.body ?? look.escalator)
  for (const piece of room.furniture) {
    yield
    const { storey = 0, tall } = piece
    drawFurniture(partOf(storey, tall ? last : storey).solid, room, floor, [piece])
  }
}

/** The holes that lie in a ring. */
const within = (ring, holes) => holes.filter((hole) => inside(ring, ...middleOf(hole)))
const middleOf = (ring) => [0, 1].map((i) => ring.reduce((sum, p) => sum + p[i], 0) / ring.length)
const ringOfShaft = ({ sides }) => ringOf(sides)

/** The lowest floor beside a wall. A shop front starts there, so that it has no gap below it. */
function lowestAt(hall, k, a, b) {
  const [du, dv] = [b[0] - a[0], b[1] - a[1]]
  const long = Math.hypot(du, dv)
  return Math.min(...[0.1, long - 0.1].map((s) => riseAt(hall, k, [a[0] + (du * s + dv * 0.05) / long, a[1] + (dv * s - du * 0.05) / long])))
}

/** The wall above and between the doors and windows to the street, from the inside. `y` is the lower end of the wall above the first floor. */
function drawStreetSide(solid, room, f, y, height, look) {
  const [x0, , z0] = f.at(0, 0)
  const at = room.openings.flatMap((o) => {
    const places = o.sides.map(({ in: { at: [x, z] } }) => [(x - x0) * f.r[0] + (z - z0) * f.r[1], (x - x0) * f.n[0] + (z - z0) * f.n[1]])
    const isHere = o.y > y - 1 && o.y < y + height && places.every(([s, d]) => Math.abs(d) < 0.01 && s > -0.01 && s < f.length + 0.01)
    return isHere ? [[...places.map(([s]) => s).sort((p, q) => p - q), o.y - y, o.y - y + o.h]] : []
  }).sort((p, q) => p[0] - q[0])
  let s = 0
  const n = [f.n[0], 0, f.n[1]]
  const quad = (s0, s1, y0, y1) => s1 - s0 > 0.001 && y1 - y0 > 0.001 && solid.poly([f.at(s0, y0), f.at(s1, y0), f.at(s1, y1), f.at(s0, y1)], n, look.front.street ?? look.front.wall)
  solid.surface = look.front.wallCover
  for (const [a, b, low, high] of at) {
    quad(s, a, 0, height)
    quad(a, b, 0, low)
    quad(a, b, high, height)
    s = b
  }
  quad(s, f.length, 0, height)
  solid.surface = COVER.plain
}

/** The edge of an opening on an upper floor: the side of the floor, a railing of glass, and fir branches with lamps on it. */
function drawEdge({ solid, glass }, room, corners, base, ceiling, k, look) {
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]
    const f = sideFrame(room, a, b, base)
    if (look.isRaw) {
      drawConcreteEdge(solid, f, ceiling - base, look.slab)
      for (const [s0, s1] of railParts(f.length, waysIn(room, k, a, b))) drawWireRail(solid, f, s0, s1, RAIL, look.rail)
      return
    }
    solid.poly([f.at(0, ceiling - base), f.at(f.length, ceiling - base), f.at(f.length, 0), f.at(0, 0)], [f.n[0], 0, f.n[1]], look.slab)
    for (const [s0, s1] of railParts(f.length, waysIn(room, k, a, b))) {
      glass.poly([f.at(s0, 0.08, -0.06), f.at(s1, 0.08, -0.06), f.at(s1, RAIL - 0.06, -0.06), f.at(s0, RAIL - 0.06, -0.06)], [f.n[0], 0, f.n[1]], [1, 1, 1])
      solid.box(f, s0, s1, RAIL - 0.06, RAIL, -0.1, -0.02, look.rail, { back: true })
      solid.box(f, s0, s1, 0, 0.08, -0.09, -0.03, WHITE, { back: true })
      if (look.isGreen) drawGarland(solid, f, s0, s1, RAIL - 0.12)
      else drawStrings(solid, f, s0, s1)
    }
  })
}

/** The walls of a hall that is two floors high: panels of painted wood with dark windows on the upper floor, and its own ceiling. */
function drawShaft(solid, room, { storey, sides, top }, floor, look) {
  const low = room.hall.storeys[storey].y + room.hall.storeys[storey].height
  const [y0, sill, lintel] = [0, room.hall.storeys[storey + 1].y - low + 1, top - low - 0.75]
  solid.surface = look.ceiling.cover
  sheet(solid, room, ringOf(sides), [], floor + top, -1, look.ceiling.colour)
  solid.surface = COVER.plain
  for (const [a, b, { windows }] of sidesOf(sides)) {
    const f = sideFrame(room, a, b, floor + low)
    const box = (s0, s1, y1, y2, d, colour) => solid.box(f, s0, s1, y1, y2, -0.2, d, colour)
    if (windows !== 'panels') box(0, f.length, y0, top - low, 0, look.front.wall)
    if (!windows) continue
    const count = Math.max(1, Math.round(f.length / (windows === 'panels' ? 1.45 : 3.4)))
    const step = f.length / count
    if (windows === 'panels') {
      box(0, f.length, y0, sill, 0, look.panel)
      box(0, f.length, lintel, top - low, 0, look.panel)
      box(0, f.length, sill, lintel, -0.12, NIGHT)
      box(0, f.length, sill - 0.05, sill + 0.05, 0.05, look.panel)
    }
    for (let i = 0; i < count; i++) {
      const [s0, s1] = [i * step, (i + 1) * step]
      if (windows === 'panels') {
        box(s0 - (i ? 0.07 : 0), s0 + 0.07, sill, lintel, 0.03, look.panel)
        // A thin raised frame on each panel.
        for (const [p, q, u, v] of [[s0 + 0.16, s1 - 0.16, 0.24, 0.27], [s0 + 0.16, s1 - 0.16, sill - 0.3, sill - 0.27], [s0 + 0.16, s0 + 0.19, 0.24, sill - 0.27], [s1 - 0.19, s1 - 0.16, 0.24, sill - 0.27]]) box(p, q, u, v, 0.02, look.panelEdge)
      } else {
        box(s0 + step * 0.2, s1 - step * 0.2, sill - 0.3, lintel - 0.2, 0.01, NIGHT)
        for (const s of [s0 + step * 0.2, s0 + step * 0.5, s1 - step * 0.2]) box(s - 0.03, s + 0.03, sill - 0.3, lintel - 0.2, 0.04, look.front.post)
      }
    }
  }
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

/** Short strings of small white lamps that hang from the edge of a floor. */
function drawStrings(builder, f, s0, s1) {
  const count = Math.round((s1 - s0) / 0.22)
  for (let n = 0; n < count; n++) for (let k = 0; k <= (n * 7) % 5; k++) spark(builder, f, 0.014, [s0 + ((n + 0.5) * (s1 - s0)) / count, -0.1 - k * 0.14, 0.04])
}

/** A roof of glass with two slopes over the opening, and the night behind it. */
function drawSkylight(solid, room, { at: [u0, v0, u1, v1], turn = 0, eaves: high, bars = 5 }, y, ridge) {
  const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  const at = (u, v, h) => {
    const [x, z] = room.frame.at(u * c + v * s, v * c - u * s)
    return [x, h, z]
  }
  const middle = (u0 + u1) / 2
  const { frame } = room
  const [right, into] = [[c, -s], [s, c]].map(([a, b]) => [0, 1].map((k) => frame.right[k] * a + frame.into[k] * b))
  const eaves = y + high
  for (const [u, side] of [[u0, 1], [u1, -1]]) {
    const n = [right[0] * side * 0.4, -0.9, right[1] * side * 0.4]
    solid.poly([at(u, v0, eaves), at(u, v1, eaves), at(middle, v1, ridge), at(middle, v0, ridge)], n, NIGHT)
    solid.poly([at(u, v0, y), at(u, v1, y), at(u, v1, eaves), at(u, v0, eaves)], [right[0] * side, 0, right[1] * side], WHITE)
    const f = { r: into, n: right, at: (s, h, d) => at(d, s, h) }
    for (let k = 0; k <= bars; k++) {
      const v = v0 + 0.04 + ((v1 - v0 - 0.08) * k) / bars
      bar(solid, f, v - 0.04, v + 0.04, [[u, eaves], [middle, ridge]], -0.1, -0.01, WHITE)
    }
  }
  for (const [v, side] of [[v0, 1], [v1, -1]]) {
    solid.poly([at(u0, v, y), at(u1, v, y), at(u1, v, eaves), at(middle, v, ridge), at(u0, v, eaves)], [into[0] * side, 0, into[1] * side], WHITE)
  }
}
