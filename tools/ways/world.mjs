// The city with all obstacles, for a player who walks through it without the page.
import * as THREE from 'three'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { TILE, keyOf, tileOf } from '../../src/tiles/grid.js'

globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const { Walker } = await import('../../src/player/Walker.js')

const place = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`
/** Obstacles are kept for this many tiles, because the whole town does not fit into the memory. */
const KEPT = 160
/** The player is 0.35 m wide on each side, and an obstacle can push them by about that much. */
const REACH = 1.2

/** Tells what an obstacle of a tile is. The builders of the tiles do not write it down. */
function namesOf(city, tx, tz) {
  const names = new Map()
  const chunk = city.town?.at(tx * TILE + 1, tz * TILE + 1)
  const note = (kind, items, at) => {
    for (const item of items) names.set(place(...at(item)), kind)
  }
  const at = ({ x, z }) => [x, z]
  note('tree', [...city.of('trees', tx, tz), ...(chunk?.of('trees', tx, tz) ?? [])], ([x, z]) => [x, z])
  note('lamp', [...city.of('lamps', tx, tz), ...(chunk?.of('lamps', tx, tz) ?? [])], at)
  note('statue', city.of('statues', tx, tz), at)
  note('bench', city.of('benches', tx, tz), at)
  note('street thing', city.of('things', tx, tz), (t) => t.at)
  const fences = [...city.of('barriers', tx, tz), ...(chunk?.of('barriers', tx, tz) ?? [])]
  const stops = chunk?.of('stops', tx, tz) ?? []
  return (c) => {
    if (c.x !== undefined) {
      const known = names.get(place(c.x, c.z))
      if (known) return known
    }
    const p = c.from ?? c.ring?.[0] ?? [c.x, c.z]
    if (stops.some((s) => Math.hypot(s.x - p[0], s.z - p[1]) < 4)) return 'bus stop'
    const onLine = ({ line }) => line.some((b, i) => i && Math.abs(Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) + Math.hypot(p[0] - b[0], p[1] - b[1]) - Math.hypot(b[0] - line[i - 1][0], b[1] - line[i - 1][1])) < 0.02)
    if (c.from && fences.some(onLine)) return fences.find(onLine).kind
    if (city.of('benches', tx, tz).some((b) => Math.hypot(b.x - p[0], b.z - p[1]) < 1.5)) return 'bench'
    return c.y0 !== undefined && c.from ? 'railing' : 'landmark'
  }
}

export function createWorld(city) {
  const tiles = new Map()
  const tile = (tx, tz) => {
    const key = keyOf(tx, tz)
    if (tiles.has(key)) return tiles.get(key)
    if (tiles.size >= KEPT) tiles.delete(tiles.keys().next().value)
    const found = new Lookup()
    const nameOf = namesOf(city, tx, tz)
    const add = (c, kind) => found.add({ ...c, kind }, c.ring ? boxOf(c.ring) : c.from ? boxOf([c.from, c.to], c.r) : boxOf([[c.x, c.z]], c.r))
    for (const c of buildTile(tx, tz, false, city).colliders) add(c, nameOf(c))
    for (const c of city.standing?.(tx * TILE, (tx + 1) * TILE, tz * TILE, (tz + 1) * TILE) ?? []) add(c, c.ring ? 'parked car' : 'traffic light')
    tiles.set(key, found)
    return found
  }
  const collidersAround = (x, z) => {
    const [tx, tz] = tileOf(x, z)
    return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => tile(tx + i, tz + k).at(x, z, REACH)))
  }
  const walker = new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, { city, isOpen: () => true, collidersAround })
  return { city, walker, collidersAround }
}
