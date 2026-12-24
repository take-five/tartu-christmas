import { roadWidth, isMain } from '../city/roads.js'
import { busyness, isWalked, onSquare, sidesOfArch, STEPS_WIDTH, SHORTEST } from '../city/paths.js'
import { Lookup, boxOf } from '../geo/Lookup.js'
import { distanceToSegment, inside } from '../geo/polygon.js'
import { KERB, splitAtJunctions, walkable, withoutIslands } from '../people/network.js'
import { clearInCity } from '../people/obstacles.js'
import { weld } from '../people/weld.js'
import { buildTile } from '../tiles/buildTile.js'
import { TILE, keyOf, tileOf } from '../tiles/grid.js'
import { CHUNK, chunkOf } from './Chunk.js'
import { insideBox, piecesOf as cutInto } from './decks.js'
import { platformOf } from './platforms.js'

/** Facade types of blocks of flats, from tools/town/kinds.py, and the square metres of floor for each person who lives there. */
const FLATS = new Set([3, 4, 5])
const ROOM_EACH = 32
/** People who live in one house and are outside at the same time, as a pull. A block with 100 flats has about 0.1. */
const OUTSIDE = 1 / 2600
/** Distances at which a place has no pull any more, in metres. */
const REACH = { flats: 80, shop: 75, stop: 55 }
const [STOP, SHOP] = [0.2, 0.45]
const MOST = 2
/** Busyness of a path without anything near it: between houses, in an open field, and in a wood or a field without lamps. */
const [QUIET, EMPTY] = [0.035, 0.006]
/** Share of the people who walk on the street itself, where it has a pavement and where it has none. */
const [BESIDE_PAVEMENT, ON_STREET] = [0.06, 0.6]
const PAVEMENT = 10

/** The map has no pavement on some main streets. People walk this far from the edge of such a street, in metres. */
const [ASIDE, PAVED] = [1.1, 1.8]
const [PART, PARALLEL] = [16, 0.85]

/** Joins the segments of a cut line that follow each other. */
export function clip(line, box) {
  const out = []
  for (const [a, b] of insideBox(line, box)) {
    const last = out.at(-1)
    if (last && Math.hypot(last.at(-1)[0] - a[0], last.at(-1)[1] - a[1]) < 1e-6) last.push(b)
    else out.push([a, b])
  }
  return out
}

const hasPeople = (r) => /^(primary|secondary|tertiary)$/.test(r.kind) && !r.area && !r.tunnel && !r.ramp
const isPath = (r) => isWalked(r) && !r.area && !r.tunnel && !r.ramp

const alongside = (a, b, c, d) => Math.abs((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) > PARALLEL * Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - c[0], d[1] - c[1])

/** Finds paths for people on foot that go in the direction of a segment near a point. */
function pavementsOf(lines) {
  const found = new Lookup()
  for (const { kind, line } of lines) if (!KERB.has(kind) && kind !== 'steps') line.slice(1).forEach((b, i) => found.add([line[i], b], boxOf([line[i], b])))
  return (x, z, [from, to], reach) => found.at(x, z, reach).some(([a, b]) => distanceToSegment(x, z, a, b) < reach && alongside(a, b, from, to))
}

/** Lines beside the main streets, on each side where the map has no pavement. */
function missingPavements(streets, hasPavement) {
  const lanes = pavementsOf(streets)
  return streets.flatMap((road) => [-1, 1].flatMap((side) => {
    const aside = roadWidth(road) / 2 + ASIDE
    const runs = [[]]
    for (const [a, b] of cutInto(road.line, PART)) {
      const size = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (size < 0.5) continue
      const [nx, nz] = [(-(b[1] - a[1]) / size) * aside * side, ((b[0] - a[0]) / size) * aside * side]
      const middle = [(a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + nz]
      // Between the two directions of a wide street nobody walks.
      const between = lanes((a[0] + b[0]) / 2 + nx * 2, (a[1] + b[1]) / 2 + nz * 2, [a, b], aside * 1.7)
      if (between || hasPavement(...middle, [a, b], PAVEMENT)) runs.push([])
      else runs.at(-1).push([a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz])
    }
    // The two points at a bend become one.
    return runs.filter((r) => r.length > 2).map((points) => ({
      kind: 'footway', width: PAVED, bridge: road.bridge, unlit: road.unlit,
      line: points.filter((_, i) => i === 0 || i === points.length - 1 || i % 2).map((p, i, all) => (i && i < all.length - 1 ? middleOf(p, points[i * 2]) : p)),
    }))
  }))
}

const middleOf = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]

/** Every line of the centre and of the loaded chunks on which people walk, with common points where they meet. */
export function walkedLines(city) {
  const centre = city.roads.filter(isPath).flatMap((r) => sidesOfArch(city, r))
  const inTown = (wanted) => [...city.town.chunks.values()].flatMap((chunk) => {
    const [x0, z0] = [chunk.cx * CHUNK, chunk.cz * CHUNK]
    return chunk.roads.filter(wanted).flatMap((r) => clip(r.line, [x0, x0 + CHUNK, z0, z0 + CHUNK]).map((line) => ({ ...r, line })))
  })
  const mapped = [...centre, ...inTown(isPath)]
  const streets = [...city.roads.filter(hasPeople), ...inTown(hasPeople)]
  return splitAtJunctions(weld([...mapped, ...missingPavements(streets, pavementsOf(mapped))]))
}

/** What brings people to a place: { x, z, pull, reach }. `places` is the list of tools/town/places.json. */
export function attractions(city, places) {
  const chunks = [...city.town.chunks.values()]
  const flats = chunks.flatMap((c) => c.houses).filter((h) => FLATS.has(h.type)).map(({ ring, height }) => {
    const [x, z] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
    const size = Math.abs(ring.reduce((sum, p, i) => sum + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) / 2)
    const long = Math.max(...ring.map((p) => Math.hypot(p[0] - x, p[1] - z)))
    return { x, z, pull: ((size * Math.max(1, Math.round(height / 3))) / ROOM_EACH) * OUTSIDE, reach: REACH.flats + long, long }
  })
  const stops = chunks.flatMap((c) => c.stops).map(({ x, z }) => ({ x, z, pull: STOP, reach: REACH.stop }))
  const shops = places.map(([x, z, pull]) => ({ x, z, pull: pull * SHOP, reach: REACH.shop + 10 * pull }))
  return [...flats, ...stops, ...shops]
}

/** Tells how busy a path of the whole city is. */
export function busynessOf(city, lines, places) {
  const pulls = new Lookup()
  for (const a of attractions(city, places)) pulls.add(a, boxOf([[a.x, a.z]], a.reach))
  const pavement = pavementsOf(lines)
  const hasPavement = (line) => {
    const [a, b] = [line[0], line.at(-1)]
    return [0.25, 0.5, 0.75].filter((t) => pavement(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, [a, b], PAVEMENT)).length > 1
  }
  return (road, line) => {
    const [x, z] = line[line.length >> 1]
    const pull = pulls.at(x, z).reduce((sum, a) => sum + a.pull * Math.max(0, 1 - Math.max(0, Math.hypot(a.x - x, a.z - z) - (a.long ?? 0) / 2) / a.reach), 0)
    const street = !KERB.has(road.kind) ? 1 : hasPavement(line) ? BESIDE_PAVEMENT : ON_STREET
    if (inside(city.centreArea, x, z)) return Math.max(busyness(city, road, [x, z]), Math.min(2, pull * street))
    const houses = city.buildingLookup.at(x, z, 45).length
    return Math.min(MOST, ((houses ? QUIET : EMPTY) + pull) * street * (road.unlit ? 0.3 : 1))
  }
}

/** Obstacles of the tiles around some lines, with the hand-made landmarks. `city.standing` has the parked cars and the poles of the traffic lights. */
function collidersAround(city, lines, known) {
  const keys = new Map()
  for (const { line } of lines) {
    const [x0, x1, z0, z1] = boxOf(line, 12)
    const [[ax, az], [bx, bz]] = [tileOf(x0, z0), tileOf(x1, z1)]
    for (let tx = ax - 1; tx <= bx + 1; tx++) for (let tz = az - 1; tz <= bz + 1; tz++) keys.set(keyOf(tx, tz), [tx, tz])
  }
  return [...keys].flatMap(([key, [tx, tz]]) => {
    if (!known.has(key)) known.set(key, [...buildTile(tx, tz, false, city).colliders, ...(city.standing?.(tx * TILE, (tx + 1) * TILE, tz * TILE, (tz + 1) * TILE) ?? [])])
    return known.get(key)
  })
}

/** Cars drive on the main streets, so people cross them only where a footway does. */
function offMainStreets(city) {
  const streets = new Lookup()
  for (const r of [...city.roads, ...[...city.town.chunks.values()].flatMap((c) => c.roads)]) {
    if (!isMain(r) || r.area || r.tunnel) continue
    r.line.slice(1).forEach((b, i) => streets.add({ a: r.line[i], b, reach: roadWidth(r) / 2 }, boxOf([r.line[i], b], roadWidth(r) / 2)))
  }
  return (x, z) => !streets.at(x, z).some(({ a, b, reach }) => distanceToSegment(x, z, a, b) < reach)
}

/** At a crossing with lights people use the crossing, and nobody comes to it along the middle of the street. */
function offLitCrossings({ litCrossings = [] }) {
  const lit = new Lookup()
  for (const { x, z, half } of litCrossings) lit.add({ x, z, half }, [x - half, x + half, z - half, z + half])
  return (x, z) => !lit.at(x, z).some((c) => Math.hypot(c.x - x, c.z - z) < c.half)
}

/** Tests whether a point is in the area of the game. Most lines are far from its edge and need only one test. */
function inArea({ area }, line) {
  const box = boxOf(line, 4)
  const crosses = area.some((p, i) => {
    const q = area[(i + 1) % area.length]
    return Math.max(p[0], q[0]) > box[0] && Math.min(p[0], q[0]) < box[1] && Math.max(p[1], q[1]) > box[2] && Math.min(p[1], q[1]) < box[3]
  })
  if (crosses) return (x, z) => inside(area, x, z)
  const whole = inside(area, ...line[0])
  return () => whole
}

/** The end of a line can lie on the border of its chunk, but the middle of its middle segment does not. */
export const chunkOfLine = ({ line }) => keyOf(...chunkOf(...middleOf(line[(line.length >> 1) - 1], line[line.length >> 1])))

/**
 * The walkable pieces of some lines of `walkedLines`. `city.litCrossings` lists the crossings with traffic lights { x, z, half }. `known` keeps the obstacles of tiles for the next call.
 * All chunks around the lines must be loaded.
 */
export function piecesOf(city, lines, { crowd, known = new Map() }) {
  const clear = clearInCity(city, collidersAround(city, lines, known))
  const [offMain, offLit] = [offMainStreets(city), offLitCrossings(city)]
  return lines.flatMap((road) => {
    const within = inArea(city, road.line)
    const kerb = KERB.has(road.kind)
    const free = (x, z, y) => within(x, z) && !onSquare(x, z) && (!kerb || (offMain(x, z) && offLit(x, z))) && clear(x, z, y)
    const found = walkable({ ...road, width: road.width ?? (roadWidth(road) || STEPS_WIDTH) }, { free, walk: city.terrain.walk })
    return found.map((piece) => ({ ...piece, crowd: Math.max(0.01, Math.round(crowd(road, piece.line) * 100) / 100) }))
  })
}

/** The places for people at the stops of a chunk: { id, crowd, slots, out }. `pieces` are the paths around it. `isDriven` tells where buses drive. */
export function platformsOf(city, chunk, pieces, { known = new Map(), isDriven = () => false } = {}) {
  if (!chunk.stops.length) return []
  const colliders = collidersAround(city, chunk.stops.map(({ x, z }) => ({ line: [[x - 20, z - 20], [x + 20, z + 20]] })), known)
  const [stands, slim] = [0.4, 0.22].map((body) => clearInCity(city, colliders, body))
  const free = (x, z, y) => !isDriven(x, z) && stands(x, z, y)
  return chunk.stops.flatMap((stop) => {
    const near = pieces.filter(({ line }) => {
      const box = boxOf(line, 40)
      return stop.x > box[0] && stop.x < box[1] && stop.z > box[2] && stop.z < box[3]
    })
    const found = platformOf(stop, near, { free, slim, terrain: city.terrain })
    return found ? [{ id: stop.id, crowd: Math.max(...near.map((p) => p.crowd)), ...found }] : []
  })
}

export const joined = (pieces) => withoutIslands(pieces, SHORTEST)
