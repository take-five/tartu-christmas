import { boxOf } from '../geo/Lookup.js'
import { distanceToSegment, edge, inside, offset } from '../geo/polygon.js'
import * as MODULES from '../landmarks/index.js'
import { SITES } from '../landmarks/sites.js'
import { ROOMS } from '../rooms/list.js'

// The deck of a landmark is sampled this often, which keeps a curved deck within 1 cm.
const DECK_SAMPLES = 32
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

const near = (ring, [x, z], reach) => inside(ring, x, z) || ring.some((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]) < reach)

/** Sites outside the detailed map get their ground from the town. See town/outsideLandmarks.js. */
function inBounds({ bounds: { x0, x1, z0, z1 } }, ring) {
  const [x, z] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  return x > x0 && x < x1 && z > z0 && z < z1
}

/** The walking surface of a landmark bridge, in the form of the decks on the map. */
function deckOf(item, { ring, height, flat }) {
  const [from, to] = [mid(ring[0], ring[3]), mid(ring[1], ring[2])]
  const heights = Array.from({ length: DECK_SAMPLES + 1 }, (_, i) => {
    const t = i / DECK_SAMPLES
    return height(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t)
  })
  return { ...item, ring, from, to, heights, width: edge([ring[0], ring[3]], 0).length, landmark: true, ...(flat && { flat }) }
}

function deckAt(site, item) {
  const deck = site?.module.deck?.(site)
  return deck && deckOf(item, deck)
}

/**
 * Takes the hand-made landmarks out of the map. The result has `landmarks`, the map without
 * the items they replace, the ids of those items as `replaced`, `footprints`, which are the outlines that they cover, `floors` to walk on, `cellars`, the outlines of rooms that need a hole in the ground, and `obstacles` for the visitors of the square. `terrain` has no decks yet.
 */
export function withLandmarks(map, terrain) {
  const [buildings, decks, points] = ['buildings', 'decks', 'statues'].map((kind) => new Map(map[kind].map((item) => [item.id, item])))
  const landmarks = Object.values(MODULES).flatMap((module) => module.ids.map((id) => {
    const item = buildings.get(id) ?? decks.get(id) ?? points.get(id)
    const ring = SITES[id] ?? item?.ring ?? (item && [[item.x, item.z]])
    if (!ring) throw new Error(`landmark ${id} has no place on the map and none in sites.js`)
    return { id, module, ring, height: item?.height, ground: terrain.ground, terrain, outside: !item && !inBounds(terrain, ring) }
  }))
  const gone = new Set(landmarks.flatMap(({ id, module }) => [id, ...(module.replaces ?? [])]))
  const footprints = landmarks.filter((l) => !l.outside).flatMap((site) => [
    ...(buildings.has(site.id) ? [{ ...buildings.get(site.id), ring: site.ring }] : []),
    ...(site.module.keepOut?.(site) ?? []).map((plot) => ({ id: site.id, ...(plot.ring ? plot : { ring: plot }) })),
  ]).map((b) => ({ ...b, landmark: true }))
  const plots = landmarks.filter((l) => l.ring.length > 1 && !decks.has(l.id)).map((l) => ({ ring: l.ring, box: boxOf(l.ring, 1) }))
  const drawn = (points) => plots.some(({ ring, box }) => points.every(([x, z]) => x > box[0] && x < box[1] && z > box[2] && z < box[3] && near(ring, [x, z], 1)))
  const open = (x, z) => ![...footprints, ...map.courts].some(({ ring }) => inside(ring, x, z))
  const left = (list) => list.filter((item) => !gone.has(item.id))
  return {
    ...map,
    landmarks,
    replaced: gone,
    footprints,
    obstacles: landmarks.flatMap((site) => site.module.obstacles?.(site) ?? []),
    grades: landmarks.flatMap((site) => site.module.grades?.(site) ?? []),
    // The glass of the shops in a hall stands a little outside its outline.
    cellars: ROOMS.filter((room) => room.isSunk).map(({ ring }) => offset(ring, 0.15)),
    floors: landmarks.flatMap((site) => site.module.floors?.(site) ?? []),
    roads: landmarks.reduce((roads, { module }) => module.roads?.(roads) ?? roads, map.roads),
    buildings: left(map.buildings),
    statues: left(map.statues),
    stairs: left(map.stairs),
    courts: map.courts.filter((c) => !drawn(c.ring)),
    barriers: map.barriers.filter((b) => !drawn(b.line)),
    trees: map.trees.filter(([x, z]) => open(x, z)),
    benches: map.benches.filter(({ x, z }) => open(x, z)),
    decks: [...landmarks.reduce((decks, { module }) => module.decks?.(decks) ?? decks, map.decks).map((item) => deckAt(landmarks.find((l) => l.id === item.id), item) ?? item), ...landmarks.filter((l) => !decks.has(l.id) && !l.outside).flatMap((site) => deckAt(site, { id: site.id, kind: 'terrace' }) ?? [])],
  }
}
