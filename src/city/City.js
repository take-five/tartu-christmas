import { Lookup, boxOf } from '../geo/Lookup.js'
import { area } from '../geo/polygon.js'
import { createTerrain } from '../geo/terrain.js'
import { TILE, keyOf, tileOf } from '../tiles/grid.js'
import { placeLamps } from './lamps.js'
import { aimBenches } from './benches.js'
import { withLandmarks } from './landmarks.js'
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
  constructor(data, heights) {
    // The decks of the landmarks start from the bare ground, and the terrain then needs those decks.
    const map = withLandmarks(data, createTerrain(heights, data).ground)
    Object.assign(this, map)
    this.terrain = createTerrain(heights, map)
    this.buildings = map.buildings.map(withHeight)
    /** Also has the outlines of landmarks, marked with `landmark`. */
    this.buildingLookup = new Lookup([...this.buildings, ...map.footprints.map(withHeight)])
    this.roadLookup = new Lookup(this.roads, (r) => r.line)
    this.benches = aimBenches(map.benches, this.roads)
    this.lamps = placeLamps(this)
    this.trees = placeTrunks(this)
    const at = ({ x, z }) => [x, z]
    this.byTile = {
      buildings: this.split(this.buildings, (b) => middle(b.ring)),
      landmarks: this.split(this.landmarks, (l) => middle(l.ring)),
      trees: this.split(this.trees, (t) => t),
      lamps: this.split(this.lamps, at),
      benches: this.split(this.benches, at),
      statues: this.split(this.statues, at),
      decks: this.split(this.decks, (d) => middle(d.ring)),
      stairs: this.split(this.stairs, (s) => middle(s.ring)),
      courts: this.split(this.courts, (c) => middle(c.ring)),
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
