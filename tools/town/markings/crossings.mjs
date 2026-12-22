import { CROSSINGS } from '../../../src/city/markings/sizes.js'

/** Free asphalt between the kerb and the first stripe. */
const KERB = 0.35
/** A crossing that touches the other street of a junction moves away from it by at most this, in metres. */
const MOVE = 3
/** A crossing keeps at least this part of its length where another street takes one end. */
const LEAST = 0.7
const MOVES = Array.from({ length: 2 * MOVE * 5 + 1 }, (_, i) => (Math.ceil(i / 2) / 5) * (i % 2 ? 1 : -1))

/** The part of a row across the street that is free, as [from, to], or null when too little of it is. */
export function freeRow(half, isFree, step = 0.2) {
  const count = Math.max(1, Math.ceil((half * 2) / step))
  const free = Array.from({ length: count + 1 }, (_, i) => -half + (half * 2 * i) / count).filter(isFree)
  const length = free.at(-1) - free[0]
  const isWhole = free.length > 1 && Math.round((length / half / 2) * count) === free.length - 1
  return isWhole && length >= half * 2 * LEAST ? [free[0], free.at(-1)] : null
}

/** The marking of a crossing on the map, or null when it has none. */
export function kindOf(tags) {
  const [markings, crossing] = [tags['crossing:markings'], tags.crossing]
  if (markings === 'no') return null
  if (markings === 'dots') return 'squares'
  if (/^(dashes|lines)/.test(markings ?? '')) return 'strokes'
  // The photo of Turu street shows stripes at crossings with lights where the map says nothing about them.
  const isMarked = markings || tags.crossing_ref === 'zebra' || ['zebra', 'marked', 'uncontrolled', 'traffic_signals'].includes(crossing)
  return isMarked ? 'zebra' : null
}

/** All marked crossings over asphalt streets: { kind, x, z, dx, dz, half, street }. */
export function findCrossings(map, ground) {
  const found = []
  const blocked = []
  for (const way of map.ways.values()) for (const id of way.nodes ?? []) {
    const node = map.nodes.get(id)
    if (node?.tags.highway !== 'crossing' || !ground.byWay.has(way.id)) continue
    const kind = kindOf(node.tags)
    const [part] = ground.near(node.x, node.z, 0.6).filter((p) => p.street.way === way.id && p.street.isStreet && p.street.isAsphalt).sort((p, q) => p.d - q.d)
    if (!kind || !part) continue
    const { street, dx, dz } = part
    const half = street.width / 2 - KERB
    const spot = ground.spot(node.x, node.z, dx, dz)
    const { deep } = CROSSINGS[kind]
    const row = (t) => freeRow(half, (d) => ![-1, 0, 1].some((u) => {
      const s = t + (u * deep) / 2
      return ground.isTaken(node.x + dx * s - dz * d, node.z + dz * s + dx * d, spot)
    }))
    const place = MOVES.map((move) => ({ move, free: row(move) })).find(({ free }) => free)
    if (!place) {
      blocked.push(id)
      continue
    }
    const { move, free: [d0, d1] } = place
    const d = (d0 + d1) / 2
    const [x, z] = [node.x + dx * move - dz * d, node.z + dz * move + dx * d]
    if (found.some((c) => Math.hypot(c.x - x, c.z - z) < 4.2 && Math.abs(c.dx * dx + c.dz * dz) > 0.8 && Math.abs((x - c.x) * dz - (z - c.z) * dx) < 3)) continue
    found.push({ kind, x, z, dx, dz, half: (d1 - d0) / 2, street, node: id })
  }
  return { crossings: found, blocked }
}
