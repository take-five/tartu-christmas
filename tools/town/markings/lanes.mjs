import { arrowParts } from '../../../src/city/markings/arrows.js'
import { LINES, TURN } from '../../../src/city/markings/sizes.js'
import { toRight } from '../../../src/traffic/Line.js'
import { laneOffset } from '../../../src/traffic/Streets.js'
import { signalOf } from '../../../src/traffic/rules.js'
import { freeRow } from './crossings.mjs'

/** Metres of solid line before a stop line or a crossing, and of long strokes before that. The photo of Turu street shows about 25 m. */
const [SOLID, WARNING] = [25, 40]
/** The same for the line between the two directions of a street. */
const [MIDDLE_SOLID, MIDDLE_WARNING] = [15, 25]
/** The line in the middle needs a street of this width. */
const TWO_WAY = 6.5
/** Outside the town the streets have lines at their edges, in km/h and metres. */
const [FAST, INSET] = [65, 0.65]
const LANE = 3.5
/** Room between the front of a car that waits and the middle of the stop line. Traffic.js stops the front of a car at the gate. */
export const AHEAD = 0.6
/** Streets between two lights of one junction are shorter than this, in metres. */
const INNER = 45
const MAIN = /^(trunk|primary|secondary|tertiary)/

/** Lines on the photo of Turu street from Soola to Riia street: long strokes all the way, and wide ones beside the lane for right turns. */
const PHOTO = new Map([1563760001, 258375156, 29981215].map((way) => [way, (index) => (index ? 'long' : 'wide')]))

const count = (tags, key) => Number.parseInt(tags[key] ?? '', 10) || 0
export const turnsOf = (tags, way) => tags[way > 0 ? 'turn:lanes:forward' : 'turn:lanes:backward'] ?? (tags.oneway ? tags['turn:lanes'] : undefined)

/** Small streets have lines only where the map says so, or where they have several lanes. */
export function hasLines({ kind, tags, isAsphalt }) {
  if (!isAsphalt || tags.lane_markings === 'no') return false
  if (MAIN.test(kind)) return true
  return tags.lane_markings === 'yes' || count(tags, 'lanes') >= (tags.oneway === 'yes' ? 2 : 3) || Object.keys(tags).some((key) => key.startsWith('turn:lanes'))
}

const pointsOf = ({ x, z }) => Array.from(x, (v, i) => [v, z[i]])
const directionAt = (points, i) => {
  const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
  const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / size, (b[1] - a[1]) / size]
}
const nearestIndex = (points, x, z) => points.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(points[best][0] - x, points[best][1] - z) ? i : best), 0)

export class Lanes {
  constructor(network, ground, crossings) {
    Object.assign(this, { network, ground, crossings })
    this.stats = { arrowsFromMap: 0, arrowsFromTraffic: 0, arrowsWithCars: 0, arrowsLeftOut: 0, stopsLeftOut: 0 }
  }

  /** Whether cars at the end of a lane wait there for others. */
  #waits(lane) {
    if (lane.to < 0) return false
    if (signalOf(lane)) return true
    const list = this.network.turns[lane.to].map((id) => this.network.list[Math.abs(id) - 1])
    return list.some((s) => s !== lane.street && s.rank > lane.rank)
  }

  /** Where cars of a lane wait, as places. Lines end at the stop line. */
  #places(lane) {
    const { line } = lane
    const signal = signalOf(lane)
    const end = signal ? Math.min(line.length, signal.s + AHEAD) : line.length
    return { end: line.pointAt(end), waits: [...lane.gates.map((g) => line.pointAt(g.s)), ...(this.#waits(lane) ? [line.pointAt(end)] : [])] }
  }

  #crossingAt(x, z, grow = 0.6) {
    return this.crossings.at(x, z, 12).some((c) => {
      const [s, d] = [(x - c.x) * c.dx + (z - c.z) * c.dz, (z - c.z) * c.dx - (x - c.x) * c.dz]
      return Math.abs(s) < 2 + grow && Math.abs(d) < c.half + grow
    })
  }

  /** The street of the map below a line at a point of its street. */
  #spot(middle, i) {
    return this.ground.spot(...middle[i], ...directionAt(middle, i))
  }

  /** A short piece between two lights lies in the middle of a large junction, where the streets have no lines. */
  #isInJunction(street) {
    if (street.length > INNER) return false
    return (street.back ? [1, -1] : [1]).every((way) => {
      const [lane] = this.network.lanes(street.id * way)
      if (lane.gates.length || lane.from < 0) return false
      return [...this.network.junction(lane.from).from.keys()].some((before) => before.street !== street && signalOf(before))
    }) && [street.a, street.b].every((node) => this.network.turns[node].length > 2)
  }

  /** Cuts a line into parts of one kind. `kindAt(i, street)` names the kind at a point. */
  #parts(points, middle, first, last, kindAt) {
    const out = []
    let part = null
    points.forEach(([x, z], i) => {
      const spot = this.#spot(middle, i)
      const [street] = spot.streets
      const isFree = i >= first && i <= last && street && hasLines(street) && !this.#crossingAt(x, z) && !this.ground.isTaken(x, z, spot)
      let kind = isFree ? kindAt(i, street) : null
      const deck = kind ? this.ground.isDeck(x, z, Boolean(street.bridge)) : false
      // The edge of a bridge has a strip of snow and a railing.
      if (deck && this.ground.isAtRail(x, z)) kind = null
      if (part && kind === part.kind && deck === part.deck) return void part.points.push([x, z])
      // The next part begins where this one ends.
      if (part && kind && deck === part.deck) part.points.push([x, z])
      part = kind ? { kind, deck, points: [[x, z]] } : null
      if (part) out.push(part)
    })
    return out.filter((p) => p.points.length > 2)
  }

  /** Lines of one street: { kind, deck, points }. */
  lines(street) {
    if (this.#isInJunction(street)) return []
    const ways = (street.back ? [1, -1] : [1]).map((way) => this.network.lanes(street.id * way))
    const width = Math.min(LANE, street.width / (street.there + street.back))
    const out = []
    const offsets = (way, index) => laneOffset(street, way, index)
    for (const lanes of ways) {
      const way = Math.sign(lanes[0].id)
      const at = lanes.map((lane) => this.#places(lane))
      const base = pointsOf(lanes[0].line)
      const middle = toRight(base, -offsets(way, 0), 0)
      const end = nearestIndex(middle, ...at[0].end)
      const waits = [...at[0].waits.map((p) => nearestIndex(middle, ...p)), ...middle.flatMap((p, i) => (this.#crossingAt(...p) ? [i] : []))]
      const ahead = (i) => Math.min(...waits.filter((w) => w >= i).map((w) => w - i))
      lanes.slice(1).forEach((lane, index) => {
        const points = toRight(middle, offsets(way, index) - width / 2, 0)
        out.push(...this.#parts(points, middle, 0, end, (i, { way: id, tags }) => {
          if (/^(no\|)+no$/.test(tags['change:lanes'] ?? '')) return 'solid'
          const photo = PHOTO.get(id)
          if (photo) return photo(index)
          const d = ahead(i)
          return d <= SOLID ? 'solid' : d <= SOLID + WARNING ? 'long' : 'short'
        }))
      })
      // Beside a central strip the left edge has a line.
      const outer = Math.max(offsets(way, lanes.length - 1) - width / 2, -street.width / 2 + INSET)
      if (!street.back && lanes.length > 1 && street.rank >= 4 && street.rank < 9) {
        out.push(...this.#parts(toRight(middle, outer, 0), middle, 0, end, (i, { kind }) => (MAIN.test(kind) && !kind.endsWith('link') ? 'solid' : null)))
      }
      if (street.speed * 3.6 > FAST) for (const side of street.back || lanes.length > 1 ? [1] : [1, -1]) {
        out.push(...this.#parts(toRight(middle, side * (street.width / 2 - INSET), 0), middle, 0, end, () => 'solid'))
      }
    }
    if (street.back && street.width >= TWO_WAY) out.push(...this.#middle(street, ways, offsets))
    return out
  }

  /** The line between the two directions. */
  #middle(street, [there, back], offsets) {
    const [mine, others] = [offsets(1, there.length - 1), offsets(-1, back.length - 1)]
    const middle = toRight(pointsOf(there[0].line), -offsets(1, 0), 0)
    const points = toRight(middle, (mine - others) / 2, 0)
    const places = [there[0], back[0]].map((lane) => this.#places(lane))
    const [last, first] = places.map(({ end }) => nearestIndex(middle, ...end))
    const waits = [...places.flatMap((p) => p.waits.map((q) => nearestIndex(middle, ...q))), ...middle.flatMap((p, i) => (this.#crossingAt(...p) ? [i] : []))]
    const isWide = there.length + back.length > 2
    return this.#parts(points, middle, first, last, (i) => {
      if (isWide) return 'double'
      const d = Math.min(...waits.map((w) => Math.abs(w - i)))
      return d <= MIDDLE_SOLID ? 'solid' : d <= MIDDLE_SOLID + MIDDLE_WARNING ? 'long' : 'short'
    })
  }

  /** Stop lines of one direction at its lights: { x, z, dx, dz, half, deck }. */
  stops(lanes) {
    const { street } = lanes[0]
    const width = Math.min(LANE, street.width / (street.there + street.back))
    const seen = new Set()
    return lanes[0].gates.flatMap((gate, k) => {
      if (seen.has(gate.from)) return []
      seen.add(gate.from)
      const { line } = lanes[0]
      const s = gate.s + AHEAD
      const [[x, z], [ax, az]] = [line.pointAt(s), line.pointAt(s - 1.5)]
      const size = Math.hypot(x - ax, z - az)
      const [dx, dz] = [(x - ax) / size, (z - az) / size]
      const way = Math.sign(lanes[0].id)
      const [right, left] = [laneOffset(street, way, 0), laneOffset(street, way, lanes.length - 1) - width / 2]
      const spot = this.ground.spot(x + dz * right, z - dx * right, dx, dz)
      // From the kerb to the line on the left side of the last lane, without the asphalt of another street.
      const [d0, d1] = [left - right + 0.15, Math.min(width / 2 + 0.6, street.width / 2 - right - 0.3)]
      const d = (d0 + d1) / 2
      const at = (e) => [x - dz * (d + e), z + dx * (d + e)]
      const free = freeRow((d1 - d0) / 2, (e) => !this.ground.isTaken(...at(e), spot) && !this.#crossingAt(...at(e), 0.3))
      if (!spot.streets[0]?.isAsphalt || !free) {
        this.stats.stopsLeftOut++
        return []
      }
      const [sx, sz] = at((free[0] + free[1]) / 2)
      return [{ x: sx, z: sz, dx, dz, half: (free[1] - free[0]) / 2, deck: this.ground.isDeck(sx, sz, Boolean(spot.streets[0].bridge)) }]
    })
  }

  /** Arrows on the lanes of one direction before a junction: { bits, x, z, dx, dz, deck }. `x, z` is the back end of the arrow. */
  arrows(lanes, places) {
    const [{ line, to }] = lanes
    const signal = signalOf(lanes[0])
    if (to < 0) return []
    return lanes.flatMap((lane) => {
      const from = this.network.junction(to).from.get(lane) ?? []
      const driven = from.reduce((bits, w) => bits | [TURN.left, TURN.ahead, TURN.right][w.side + 1], 0)
      const end = signal ? lane.gates.at(-1).s + AHEAD : lane.line.length
      return places.flatMap((away) => {
        const s = end - away
        if (s < 3) return []
        const [[x, z], [bx, bz]] = [lane.line.pointAt(s), lane.line.pointAt(s + 5)]
        const [dx, dz] = [(bx - x) / 5, (bz - z) / 5]
        const right = laneOffset(lane.street, Math.sign(lane.id), lane.index)
        const spot = this.ground.spot(x + dz * right, z - dx * right, dx, dz)
        const [street] = spot.streets
        if (!street || !hasLines(street)) return []
        const { tags } = street
        const mapped = turnsOf(tags, tags.oneway === '-1' ? -spot.way : spot.way)?.split('|')
        const isWhole = mapped?.length === lanes.length
        if (!mapped && !(signal && lanes.length > 1)) return []
        const bits = isWhole ? withCars(mapped, lane.index, driven) : driven
        if (!bits) return []
        const isFree = arrowParts(bits).every(([t0, d0, t1, d1, w]) => {
          const [ut, ud] = [t1 - t0, d1 - d0].map((v) => (v * w) / Math.hypot(t1 - t0, d1 - d0))
          return [[t0 - ud, d0 + ut], [t0 + ud, d0 - ut], [t1, d1]].every(([t, d]) => {
            const place = [x + dx * t - dz * d, z + dz * t + dx * d]
            return !this.#crossingAt(...place) && !this.ground.isTaken(...place, spot)
          })
        })
        if (!isFree) {
          this.stats.arrowsLeftOut++
          return []
        }
        this.stats[!isWhole ? 'arrowsFromTraffic' : bits === bitsOf(mapped.at(-1 - lane.index)) ? 'arrowsFromMap' : 'arrowsWithCars']++
        return [{ bits, x, z, dx, dz, deck: this.ground.isDeck(x, z, Boolean(street.bridge)) }]
      })
    })
  }
}

/** Turns of one lane on the map, such as `through;right`. */
export function bitsOf(text) {
  return text.split(';').reduce((bits, turn) => bits | (/^(slight_|sharp_)?left$/.test(turn) ? TURN.left : /^(slight_|sharp_)?right$/.test(turn) ? TURN.right : turn === 'through' ? TURN.ahead : 0), 0)
}

/**
 * The turns of a lane on the map, and the ones that the cars of the page make from it. Without them a car would go
 * straight on from a lane that shows only a turn. At a fork the cars go "ahead" on both sides, and the map is right.
 */
export function withCars(mapped, index, driven) {
  const turns = mapped.at(-1 - index)
  const bits = bitsOf(turns)
  const isFork = /slight/.test(turns) || !mapped.some((t) => bitsOf(t) & TURN.ahead)
  return !bits || isFork ? bits : bits | driven
}

export const idOf = (kind) => LINES[kind].id
