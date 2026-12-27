import { boxOf } from '../../geo/Lookup.js'
import { distanceToSegment, inside } from '../../geo/polygon.js'
import { TREE, place } from '../../square/layout.js'
import { SIZE } from '../../geo/MeshBuilder.js'

/** Doors, shop windows, rooms and people are below this height, and they stay straight. */
const STRAIGHT = 3.8
/** How far a wall moves for each metre of `reach`, and how much higher or lower it becomes. */
const [LEAN, WAVE] = [0.1, 0.066]
/** The roofs are this much higher above the eaves. */
const TALLER = 1.42
/** Around a bridge and the big tree nothing moves, because their other parts are not in the mesh of the tile. From, to in metres. */
const [STILL, MOVING] = [3, 18]
/** A longer edge gets a point in its middle, or it would cut through a bent wall. */
const LONGEST = 6

const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** A bend grows with the height, so a house leans like a tree in the wind and not like a falling box. */
const reachOf = (h) => (h <= STRAIGHT ? 0 : (h - STRAIGHT) ** 2 / (h - STRAIGHT + 5))

/**
 * Bends the town. All houses share one smooth field of directions, because walls that touch must stay together,
 * and a garland must end at its wall. `ground(x, z)` is the terrain.
 */
export class Bend {
  constructor(decks, ground) {
    this.ground = ground
    this.still = [...decks.map(({ ring }) => ring), [place(TREE.u, TREE.v)]].map((ring) => ({ ring, box: boxOf(ring, MOVING) }))
  }

  /** 0 for a place that stays as it is, and 1 for the rest. */
  share(x, z) {
    let share = 1
    for (const { ring, box } of this.still) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue
      const d = ring.length > 2 && inside(ring, x, z) ? 0 : Math.min(...ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length])))
      share = Math.min(share, smooth((d - STILL) / (MOVING - STILL)))
    }
    return share
  }

  /** The move of a point as [dx, dy, dz]. */
  at(x, y, z) {
    const reach = reachOf(y - this.ground(x, z))
    if (!reach) return [0, 0, 0]
    const k = reach * this.share(x, z)
    return [
      k * LEAN * (Math.sin(x / 8.7 + z / 15.1 + 0.8) + 0.5 * Math.sin(z / 6.3 - x / 21)),
      k * WAVE * (Math.sin(x / 6.1 - z / 9.7 + 2.1) + 0.6 * Math.sin(z / 5.2 + x / 13)),
      k * LEAN * (Math.sin(z / 9.1 - x / 13.3 + 2.4) + 0.5 * Math.sin(x / 7.1 + z / 17)),
    ]
  }

  /** Moves the points of a list [x, y, z, x, ...]. */
  move(list) {
    for (let k = 0; k < list.length; k += 3) {
      const [dx, dy, dz] = this.at(list[k], list[k + 1], list[k + 2])
      list[k] += dx
      list[k + 1] += dy
      list[k + 2] += dz
    }
  }

  /** Everything in the lists of a builder, see createContext() of tiles/buildTile.js. */
  apply(ctx, { fine = true } = {}) {
    for (const [name, builder] of Object.entries(ctx.builders)) {
      if (fine) split(builder, (x, y, z) => y - this.ground(x, z) > STRAIGHT, ctx.figures.flatMap(({ spans }) => (spans[name] ? [spans[name]] : [])))
      this.move(builder.position)
    }
    this.move(ctx.bulbs.position)
    for (const light of ctx.field.lights) {
      const [dx, dy, dz] = this.at(light.x, light.y, light.z)
      Object.assign(light, { x: light.x + dx, y: light.y + dy, z: light.z + dz })
    }
    for (const { matrix: m } of ctx.figures) this.at(m[12], m[13], m[14]).forEach((d, i) => { m[12 + i] += d })
  }
}

const LISTS = ['position', 'normal', 'uv', 'color', 'win', 'surf']

/**
 * Halves the long edges of triangles with a high corner until none is longer than LONGEST. Only the length counts, so two triangles
 * beside an edge agree.
 * `spans` are ranges [start, count] of the index, and they keep their triangles.
 */
export function split(builder, isHigh, spans = []) {
  const { position: p, index } = builder
  const lists = LISTS.filter((l) => builder[l].length).map((l) => [builder[l], SIZE[l]])
  const middles = new Map()
  const isLong = (a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) > LONGEST
  const middle = (a, b) => {
    const id = a < b ? a * 4294967 + b : b * 4294967 + a
    let m = middles.get(id)
    if (m === undefined) {
      middles.set(id, (m = p.length / 3))
      for (const [list, size] of lists) for (let k = 0; k < size; k++) list.push((list[a * size + k] + list[b * size + k]) / 2)
    }
    return m
  }
  const out = []
  const add = (a, b, c) => {
    const [ab, bc, ca] = [isLong(a, b), isLong(b, c), isLong(c, a)]
    if (!ab && !bc && !ca) return void out.push(a, b, c)
    // Turned so that the first edge is long, and the last one too if two are.
    if (!ab || (bc && !ca)) return add(b, c, a)
    const m = middle(a, b)
    if (!bc && !ca) return add(a, m, c), add(m, b, c)
    const n = middle(c, a)
    if (!bc) return add(a, m, n), add(m, b, n), add(n, b, c)
    const o = middle(b, c)
    add(a, m, n), add(m, b, o), add(n, o, c), add(m, o, n)
  }
  const moved = new Map()
  const borders = new Set(spans.flatMap(([start, count]) => [start, start + count]))
  for (let i = 0; i <= index.length; i += 3) {
    if (borders.has(i)) moved.set(i, out.length)
    const corners = index.slice(i, i + 3)
    if (corners.some((k) => isHigh(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]))) add(...corners)
    else out.push(...corners)
  }
  for (const span of spans) [span[0], span[1]] = [moved.get(span[0]), moved.get(span[0] + span[1]) - moved.get(span[0])]
  builder.index = out
}

/** The usual height of the lower edges of the roof triangles from `from` on, by their area. */
function eaveOf({ position: p, index }, from) {
  const lows = []
  let all = 0
  for (let i = from; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const size = Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[c] - p[a]))
    lows.push([Math.min(p[a + 1], p[b + 1], p[c + 1]), size])
    all += size
  }
  lows.sort((a, b) => a[0] - b[0])
  let sum = 0
  return lows.find(([, size]) => (sum += size) >= all * 0.3)?.[0] ?? null
}

/** Runs `build`, which adds one house, and then makes its roof higher. */
export function withTallRoof(ctx, build) {
  const lists = [...Object.values(ctx.builders).map((b) => b.position), ctx.bulbs.position]
  const from = lists.map((l) => l.length)
  const { roof } = ctx.builders
  const first = roof.index.length
  build()
  const eave = eaveOf(roof, first)
  if (eave === null) return
  lists.forEach((list, i) => {
    for (let k = from[i] + 1; k < list.length; k += 3) if (list[k] > eave) list[k] = eave + (list[k] - eave) * TALLER
  })
}
