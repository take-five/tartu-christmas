import { boxOf } from '../../geo/Lookup.js'
import { distanceToSegment, inside } from '../../geo/polygon.js'
import { TREE, place } from '../../square/layout.js'
import { SIZE } from '../../geo/MeshBuilder.js'

/** Doors, shop windows, rooms and people are below this height, and they stay straight. */
const STRAIGHT = 3.5
/** How far a wall moves for each metre of `reach`, and how much higher or lower it becomes. With twice as much the town was hard to recognise. */
const [LEAN, WAVE] = [0.08, 0.025]
/** The waves are this much longer than a house, so that a house leans one way and does not curve like a ribbon. */
const LONG = 3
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
  /** `calm` has buildings [{ ring, share }] that take only this share of the bend. */
  constructor(decks, ground, calm = []) {
    this.ground = ground
    this.still = [...decks, { ring: [place(TREE.u, TREE.v)] }, ...calm].map(({ ring, share = 0 }) => ({ ring, least: share, box: boxOf(ring, MOVING) }))
  }

  /** 0 for a place that stays as it is, less than 1 for a calm building, and 1 for the rest. */
  share(x, z) {
    let share = 1
    for (const { ring, least, box } of this.still) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue
      const d = ring.length > 2 && inside(ring, x, z) ? 0 : Math.min(...ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length])))
      share = Math.min(share, least + (1 - least) * smooth((d - STILL) / (MOVING - STILL)))
    }
    return share
  }

  /** The move of a point as [dx, dy, dz]. */
  at(x, y, z) {
    const reach = reachOf(y - this.ground(x, z))
    if (!reach) return [0, 0, 0]
    const k = reach * this.share(x, z)
    const [a, b] = [x / LONG, z / LONG]
    return [
      k * LEAN * (Math.sin(a / 8.7 + b / 15.1 + 0.8) + 0.5 * Math.sin(b / 6.3 - a / 21)),
      k * WAVE * (Math.sin(a / 6.1 - b / 9.7 + 2.1) + 0.6 * Math.sin(b / 5.2 + a / 13)),
      k * LEAN * (Math.sin(b / 9.1 - a / 13.3 + 2.4) + 0.5 * Math.sin(a / 7.1 + b / 17)),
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

  /** Matrices of things that hang on what is bent. */
  moved(matrices) {
    for (const { elements: m } of matrices) this.at(m[12], m[13], m[14]).forEach((d, i) => { m[12 + i] += d })
    return matrices
  }

  /** Everything in the lists of a builder, see createContext() of tiles/buildTile.js. */
  apply(ctx, { fine = true } = {}) {
    for (const [name, builder] of Object.entries(ctx.builders)) {
      if (fine) split(builder, (x, y, z) => y - this.ground(x, z) > STRAIGHT, { spans: ctx.figures.flatMap(({ spans }) => (spans[name] ? [spans[name]] : [])) })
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
 * Halves the long edges of triangles with a high corner until none is longer than `longest`. Only the length counts, so two triangles
 * beside an edge agree. `longest` can also be a function of the middle (x, y, z) of an edge.
 * `spans` are ranges [start, count] of the index, and they keep their triangles. Triangles before `from` stay as they are.
 */
export function split(builder, isHigh, { spans = [], from = 0, longest = LONGEST } = {}) {
  const { position: p, index } = builder
  const lists = LISTS.filter((l) => builder[l].length).map((l) => [builder[l], SIZE[l]])
  const middles = new Map()
  const limit = typeof longest === 'function' ? (a, b) => longest(...[0, 1, 2].map((k) => (p[a * 3 + k] + p[b * 3 + k]) / 2)) : () => longest
  const isLong = (a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) > limit(a, b)
  const middle = (a, b) => {
    const id = a < b ? a * 4294967 + b : b * 4294967 + a
    let m = middles.get(id)
    if (m === undefined) {
      middles.set(id, (m = p.length / 3))
      for (const [list, size] of lists) for (let k = 0; k < size; k++) list.push((list[a * size + k] + list[b * size + k]) / 2)
    }
    return m
  }
  const out = index.slice(0, from)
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
  for (let i = from; i <= index.length; i += 3) {
    if (borders.has(i)) moved.set(i, out.length)
    const corners = index.slice(i, i + 3)
    if (corners.some((k) => isHigh(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]))) add(...corners)
    else out.push(...corners)
  }
  for (const span of spans) [span[0], span[1]] = [moved.get(span[0]), moved.get(span[0] + span[1]) - moved.get(span[0])]
  builder.index = out
}
