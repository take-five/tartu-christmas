import { Lookup, boxOf } from '../geo/Lookup.js'
import { withSteps, withoutCovered } from '../geo/overlaps.js'
import { area, distanceToSegment, inside } from '../geo/polygon.js'
import { createTerrain } from '../geo/terrain.js'
import { FOUNTAIN, place } from '../square/layout.js'
import { iceFloor } from '../iceFishing/sheet.js'
import { rinkFloors } from '../square/rink.js'
import { quayLamps, quayPieces } from '../river/pieces.js'
import { withRiverEdge } from '../river/riverEdge.js'
import { withCarParks } from '../parking/withCarParks.js'
import { TILE, keyOf, tileOf } from '../tiles/grid.js'
import { placeLamps } from './lamps.js'
import { aimBenches } from './benches.js'
import { packNames } from './facade/labels.js'
import { textsOf } from './fronts/format.js'
import { withPassages } from '../passages/passages.js'
import { withLandmarks } from './landmarks.js'
import { signTexts } from './signs/names.js'
import { placeSigns } from './signs/placeSigns.js'
import { placeTrunks } from './trunks.js'

// A wall can look onto a street that is 24 m away. Neighbours within that distance can block the view.
const REACH = 26

const middle = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)

/** Small buildings without a mapped height are sheds. The others get levels by size. */
function withHeight(building) {
  if (building.height || building.levels) return building
  const size = area(building.ring)
  const small = size < 45 || ['shed', 'garage', 'garages', 'kiosk', 'carport', 'service'].includes(building.kind)
  return { ...building, levels: small ? 1 : size < 160 ? 2 : 3 }
}

/** The map of the centre with quick access by place. It is used by the page and by the worker. */
export class City {
  constructor(source, heights, withEdge = withRiverEdge) {
    const data = withCarParks(source)
    // The decks of the landmarks start from the bare ground, and the terrain then needs those decks.
    const bare = createTerrain(heights, data)
    const map = withEdge(withLandmarks(data, bare))
    Object.assign(this, map)
    this.terrain = createTerrain(heights, { ...map, floors: [...rinkFloors(bare.ground), ...map.floors], ice: iceFloor(bare.level) })
    // A landmark that lowers the ground also stands on the new ground.
    for (const site of this.landmarks) if (site.module.grades) site.ground = this.terrain.ground
    // `fronts` has the described houses from public/fronts.json by their id.
    const fronts = source.fronts ?? {}
    this.fronts = fronts
    /** The space between the houses, from public/streets.json. */
    this.streets = source.streets ?? []
    this.things = [{ kind: 'kissingStudents', at: place(FOUNTAIN.u, FOUNTAIN.v) }, ...this.streets.flatMap((s) => s.things ?? [])]
    this.beds = map.grass.filter((g) => g.kind === 'flowerbed')
    /** The walls and fences of the map within 1.5 m of a place. */
    this.barriersAt = ([x, z]) => map.barriers.filter(({ line }) => line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < 1.5))
    const gone = new Set(this.streets.flatMap((s) => (s.gone ?? []).flatMap(({ at }) => this.barriersAt(at))))
    const added = (kind, list = []) => list.map((b) => ({ kind, ...b }))
    this.barriers = [...map.barriers.filter((b) => !gone.has(b)), ...this.streets.flatMap((s) => [...added('hedge', s.hedges), ...added('fence', s.fences), ...added('gardenWall', s.walls)])]
    // The museum women have their own model, so the plain stand-in there goes away. The bench of the map is their block of granite.
    const women = this.things.filter((t) => t.kind === 'museumWomen')
    const apart = ({ x, z }) => !women.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 4)
    this.statues = map.statues.filter(apart)
    this.buildings = withSteps(withoutCovered(map.buildings)).map((b) => withPassages({ ...withHeight(b), ...(fronts[b.id] && { front: fronts[b.id] }) }))
    /** Also has the outlines of landmarks, marked with `landmark`. */
    this.buildingLookup = new Lookup([...this.buildings, ...map.footprints.map(withHeight)])
    this.roadLookup = new Lookup(this.roads, (r) => r.line)
    /** The places of the street names and of the names on shop signs on the text sheet. */
    this.labels = packNames(signTexts(this.roads), textsOf(Object.values(fronts)))
    this.lamps = placeLamps({ ...this, lamps: [...quayLamps(this.terrain.banks), ...map.lamps, ...this.streets.flatMap((s) => (s.lamps ?? []).map(({ at: [x, z], kind = 'park', facing = 90 }) => ({ x, z, kind, facing: [Math.sin((facing * Math.PI) / 180), -Math.cos((facing * Math.PI) / 180)], described: true })))] })
    /** The trees and benches of the map inside an outline. */
    this.plantedIn = (ring) => [...map.trees.filter(([x, z]) => inside(ring, x, z)), ...map.benches.filter(({ x, z }) => inside(ring, x, z))]
    const cleared = new Set(this.streets.flatMap((s) => (s.cleared ?? []).flatMap(({ ring }) => this.plantedIn(ring))))
    const stands = (item) => !cleared.has(item)
    this.benches = aimBenches(map.benches.filter((b) => apart(b) && stands(b)), this.roads)
    const spruces = map.trees.filter((t) => t[4])
    /** The spruce of the map within 1.5 m of a place. */
    this.spruceAt = ([x, z]) => spruces.find((t) => Math.hypot(t[0] - x, t[1] - z) < 1.5)
    const leafy = new Set(this.streets.flatMap((s) => (s.leafy ?? []).map(({ at }) => this.spruceAt(at))))
    this.trees = placeTrunks({ ...this, trees: [
      ...map.trees.filter(stands).map((t) => (leafy.has(t) ? [...t.slice(0, 4), 0] : t)),
      ...this.streets.flatMap((s) => (s.trees ?? []).map(({ at: [x, z], height, crown, conifer }) => [x, z, height, crown, conifer ? 1 : 0])),
    ] })
    this.quayPieces = quayPieces(this.terrain.banks)
    let signs
    /**
     * The street signs of one house. Only the worker needs them, so the page does not search for their places.
     * This uses the centre alone, also when the town is joined to it, because the loaded part of the town changes.
     */
    this.signsOf = ({ id }) => {
      signs ??= placeSigns(this)
      return (signs.get(id) ?? []).map((sign) => ({ ...sign, name: this.labels.streets.get(sign.text) }))
    }
    const at = ({ x, z }) => [x, z]
    this.byTile = {
      buildings: this.split(this.buildings, (b) => middle(b.ring)),
      landmarks: this.split(this.landmarks, (l) => middle(l.ring)),
      trees: this.split(this.trees, (t) => t),
      lamps: this.split(this.lamps, at),
      benches: this.split(this.benches, at),
      things: this.split(this.things, (t) => t.at),
      beds: this.split(this.beds, (b) => middle(b.ring)),
      statues: this.split(this.statues, at),
      decks: this.split(this.decks, (d) => middle(d.ring)),
      stairs: this.split(this.stairs, (s) => middle(s.ring)),
      courts: this.split(this.courts, (c) => middle(c.ring)),
      quayPieces: this.split(this.quayPieces, at),
      boats: this.split(this.boats, at),
      carParks: this.split(this.carParks, at),
      barriers: this.split(this.barriers, (b) => middle(b.line)),
    }
  }

  split(items, position) {
    return Map.groupBy(items, (item) => keyOf(...tileOf(...position(item))))
  }

  of(kind, tx, tz) {
    return this.byTile[kind].get(keyOf(tx, tz)) ?? []
  }

  /** A height that no part of the roof exceeds. Without a measured height it is an upper estimate from the levels. */
  roofTop({ ring, base, height, levels, roof }) {
    const foot = base ?? Math.max(...ring.map(([x, z]) => this.terrain.ground(x, z)))
    const measured = Math.max(height ?? 0, ...(roof?.points ?? []).map((p) => p[1]))
    return foot + (measured || levels * 3.5 + 5.5)
  }

  /** What a building needs to know about its street. */
  around(ring) {
    const box = boxOf(ring, REACH)
    return { buildings: this.buildingLookup.near(box), roads: this.roadLookup.near(box) }
  }
}

export const tileBox = (tx, tz, grow = 0) => [tx * TILE - grow, (tx + 1) * TILE + grow, tz * TILE - grow, (tz + 1) * TILE + grow]
