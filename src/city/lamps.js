import { Lookup } from '../geo/Lookup.js'
import { LAMPS as SLED_HILL } from '../kassitoome/site.js'
import { distanceToSegment, edge, inside } from '../geo/polygon.js'
import { locate } from '../square/layout.js'
import { inOldTown } from './oldTown.js'
import { hasVehicles, isMain, isStone, roadWidth } from './roads.js'

// Only 49 lamps are on the map. The others follow the usual practice for each kind of street.
const LANTERN = { kind: 'lantern', spacing: 27 }
const MAST = { kind: 'mast', spacing: 31 }
const PARK = { kind: 'park', spacing: 38 }
const HILL_ROAD = { kind: 'lantern', spacing: 48 }
const HILL_PATH = { kind: 'park', spacing: 75 }
const CLEAR = 18
/** No lamp stands between a promenade and its railing. */
const KEEP_OFF = 1.5

function ruleFor(road, x, z, parks) {
  const park = parks.at(x, z).find((p) => inside(p.ring, x, z))
  const hill = park?.name === 'Toomemägi'
  if (isMain(road)) return MAST
  if (hasVehicles(road) || road.kind === 'pedestrian') {
    if (road.kind === 'service' && !park) return null
    if (hill) return HILL_ROAD
    return isStone(road) || road.kind === 'pedestrian' || inOldTown(x, z) ? LANTERN : MAST
  }
  if (!park) return null
  return hill ? HILL_PATH : PARK
}

const onSquare = (x, z) => {
  const [u, v] = locate(x, z)
  return u > -42 && u < 118 && Math.abs(v) < 24
}

/** Every lamp of the centre: { x, z, kind, y?, facing: [dx, dz] towards the road }. */
export function placeLamps({ roads, parks, decks, lamps: mapped, buildingLookup, roadLookup, terrain, streets = [] }) {
  // data/streets has every lamp inside these outlines.
  const known = streets.flatMap((s) => (s.lampsKnown ?? []).map(({ ring }) => ring))
  const parkLookup = new Lookup(parks)
  const placed = new Lookup()
  const lamps = []
  const put = (lamp) => {
    lamps.push(lamp)
    placed.add(lamp, [lamp.x, lamp.x, lamp.z, lamp.z])
  }
  const inBuilding = (x, z) => buildingLookup.at(x, z, 0.5).some((b) => inside(b.ring, x, z) || b.ring.some((p, i) => distanceToSegment(x, z, p, b.ring[(i + 1) % b.ring.length]) < 0.45))
  const onRoad = (x, z) => roadLookup.at(x, z, 8).some((r) => hasVehicles(r) && r.line.some((p, i) => i && distanceToSegment(x, z, r.line[i - 1], p) < roadWidth(r) / 2 + 0.2))
  const free = (x, z) => !onSquare(x, z) && !known.some((ring) => inside(ring, x, z)) && !placed.at(x, z, CLEAR).some((l) => Math.hypot(l.x - x, l.z - z) < CLEAR)
    && !inBuilding(x, z) && !onRoad(x, z) && terrain.bed(x, z) > terrain.level + 0.3 && !(terrain.banks.at(x, z)?.d < KEEP_OFF) && !decks.some((d) => inside(d.ring, x, z))

  // These have their own place and kind.
  for (const lamp of SLED_HILL) put(lamp)
  for (const { x, z, described, kind = 'park', facing = [1, 0] } of mapped) if (described || free(x, z)) put({ x, z, kind, facing })
  for (const deck of decks) if (deck.width > 7 && !deck.landmark) lampsOnDeck(deck, put)
  // Lamps of the big streets go first, because a side street must not take their places.
  const sorted = roads.filter((r) => !r.area && !r.tunnel && !r.bridge && !r.steps).toSorted((a, b) => roadWidth(b) - roadWidth(a))
  for (const road of sorted) {
    let left = 6
    let side = 1
    for (let i = 1; i < road.line.length; i++) {
      const e = edge([road.line[i - 1], road.line[i]], 0)
      if (!e.length) continue
      let s = left
      for (; s < e.length; ) {
        const [cx, cz] = [e.a[0] + e.dir[0] * s, e.a[1] + e.dir[1] * s]
        const rule = ruleFor(road, cx, cz, parkLookup)
        s += rule?.spacing ?? 20
        if (!rule) continue
        const reach = roadWidth(road) / 2 + 0.8
        for (const k of [side, -side]) {
          const [x, z] = [cx + e.normal[0] * reach * k, cz + e.normal[1] * reach * k]
          if (!free(x, z)) continue
          put({ x, z, kind: rule.kind, facing: [-e.normal[0] * k, -e.normal[1] * k] })
          side = isMain(road) ? -k : k
          break
        }
      }
      left = s - e.length
    }
  }
  return lamps
}

/** Lamps along both sides of a large bridge, above the water. */
function lampsOnDeck({ from, to, width, heights, kind }, put) {
  const e = edge([from, to], 0)
  const count = Math.max(2, Math.round(e.length / 28))
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count
    const y = heights[Math.round(t * (heights.length - 1))]
    const side = k % 2 ? 1 : -1
    const reach = (width / 2 - 0.35) * side
    put({ x: from[0] + (to[0] - from[0]) * t + e.normal[0] * reach, z: from[1] + (to[1] - from[1]) * t + e.normal[1] * reach, y, kind: kind === 'pedestrian' ? 'lantern' : 'mast', facing: [-e.normal[0] * side, -e.normal[1] * side] })
  }
}
