import { Lookup, boxOf } from '../geo/Lookup.js'
import { stepped, uncovered } from '../geo/overlaps.js'
import { inside } from '../geo/polygon.js'
import { withPassages } from '../passages/passages.js'
import { each, lastOf, mapped } from '../pieces.js'
import { TILE, keyOf, tileOf } from '../tiles/grid.js'
import { barriersIn } from './barrierKinds.js'
import { deckHeight, insideBox, piecesOf } from './decks.js'
import { sampler, unpacking } from './heights.js'

/** Tiles along one side of a chunk, and its length in metres. */
export const SIDE = 6
export const CHUNK = SIDE * TILE
const STEP = 4
const NODES = CHUNK / STEP + 3

export const chunkOf = (x, z) => [Math.floor(x / CHUNK), Math.floor(z / CHUNK)]
/** The coordinate `v`, moved into the chunk with the number `c`. */
export const clampTo = (v, c) => Math.max(c * CHUNK, Math.min((c + 1) * CHUNK - 1, v))

const middle = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)

/**
 * One file of the town. Its lines and outlines go a little beyond its border,
 * so everything in one of its tiles can be built without another chunk.
 */
export class Chunk {
  constructor(cx, cz, data, plots) {
    Object.assign(this, { cx, cz, key: keyOf(cx, cz) })
    if (data) lastOf(this.filling(data, plots))
  }

  /** Reads the file in small steps, because all of it takes longer than the page can wait. The chunk is ready after the last one. */
  *filling(data, plots = { replaced: new Set(), covers: () => false, lampsKnown: () => false }) {
    const { cx, cz } = this
    const [x0, z0] = [cx * CHUNK, cz * CHUNK]
    const place = (list, size = 2) => {
      const out = []
      for (let i = 0; i < list.length; i += size) out.push([x0 + list[i] / 10, ...(size === 3 ? [list[i + 1] / 10] : []), z0 + list[i + size - 1] / 10])
      return out
    }
    const { houses = [], outlines = [], roads = [], areas = [], water = [], parks = [], decks = [], trees = [], lamps = [], stops = [], barriers = [] } = data
    this.bed = sampler(yield* unpacking(data.heights, NODES, NODES), x0 - STEP, z0 - STEP, STEP, NODES, NODES)
    yield
    const all = yield* mapped(houses, ([id, type, base, height, ring, roof]) => ({
      id, type, base: base / 100, height: height / 10, ring: place(ring), landmark: plots.replaced.has(id),
      // Only the worker needs the roof, and only for tiles in view.
      roof: roof && (() => ({ points: place(roof[0], 3), faces: roof[1], walls: roof[2] })),
    }))
    yield
    this.houses = (yield* stepped(yield* uncovered(all))).map(withPassages)
    yield
    const neighbours = (yield* mapped(outlines, ([id, base, height, ring]) => ({ id, base: base / 100, height: height / 10, ring: place(ring), landmark: plots.replaced.has(id) }))).map(withPassages)
    this.buildingLookup = yield* Lookup.filled([...this.houses, ...neighbours])
    yield
    this.roads = [...(yield* mapped(roads, (r) => ({ ...r, line: place(r.line) }))), ...areas.map((r) => ({ ...r, line: place(r.line), holes: r.holes?.map((h) => place(h)) }))]
    this.roadLookup = yield* Lookup.filled(this.roads, (r) => r.line)
    yield
    this.water = water.map((w) => ({ ...w, level: w.level / 100, ring: place(w.ring) })).map((w) => ({ ...w, box: boxOf(w.ring) }))
    this.parks = parks.map((p) => ({ ring: place(p.ring) }))
    this.decks = decks.filter((d) => !plots.replaced.has(d.id)).map((d) => ({ ...d, line: place(d.line), heights: d.heights.map((h) => h / 100) })).map((d) => ({ ...d, box: boxOf(d.line, d.left + d.right) }))
    this.trees = []
    for (let i = 0; i < trees.length; i += 5) this.trees.push([x0 + trees[i] / 10, z0 + trees[i + 1] / 10, trees[i + 2] / 2, trees[i + 3] / 2, trees[i + 4]])
    this.trees = this.trees.filter((t) => !plots.covers(...t))
    yield
    this.barriers = barriersIn(barriers, x0, z0)
    yield
    this.lamps = lamps
    this.stops = stops.map(([id, name, x, z, shelter, turn = 0]) => ({ id, name, x: x0 + x / 10, z: z0 + z / 10, shelter: shelter > 0, turn }))
    this.rails = this.roads.filter((r) => r.kind === 'railway').flatMap(({ line }) => insideBox(line, [x0, x0 + CHUNK, z0, z0 + CHUNK])).flatMap((part) => piecesOf(part, 16))
    yield
    const at = ({ x, z }) => [x, z]
    const split = function* (items, position) {
      const tiles = new Map()
      yield* each(items, (item) => {
        const key = keyOf(...tileOf(...position(item)))
        if (!tiles.has(key)) tiles.set(key, [])
        tiles.get(key).push(item)
      })
      return tiles
    }
    this.byTile = {
      stops: yield* split(this.stops, at),
      decks: yield* split(this.decks.flatMap((deck) => deck.line.slice(1).map((b, i) => ({ deck, i, line: [deck.line[i], b] }))), (d) => middle(d.line)),
      rails: yield* split(this.rails, (line) => middle(line)),
      // The tool puts a house into the chunk of its centre of area. The mean of its corners can be beyond the border.
      houses: yield* split(this.houses.filter((h) => !h.landmark), ({ ring }) => middle(ring).map((v, i) => clampTo(v, [cx, cz][i]))),
      barriers: yield* split(this.barriers, (b) => middle(b.line)),
      trees: yield* split(this.trees, (t) => t),
      lamps: yield* split(this.lamps.map(([x, z, kind, fx, fz, y]) => ({ x: x0 + x / 10, z: z0 + z / 10, kind: ['mast', 'park', 'lantern'][kind], facing: [fx / 100, fz / 100], y: y === undefined ? undefined : y / 100 })).filter(({ x, z }) => !plots.covers(x, z) && !plots.lampsKnown(x, z)), at),
    }
  }

  of(kind, tx, tz) {
    return this.byTile[kind].get(keyOf(tx, tz)) ?? []
  }

  /** Heights of the bridges over or under a point. */
  decksAt(x, z) {
    return this.decks.map((d) => deckHeight(d, x, z)).filter((y) => y !== null)
  }

  inRiver(x, z) {
    return this.water.some(({ river, box, ring }) => river && x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3] && inside(ring, x, z))
  }
}
