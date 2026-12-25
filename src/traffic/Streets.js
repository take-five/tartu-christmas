import { TURN as TURNS } from '../city/markings/sizes.js'
import { distanceToSegment } from '../geo/polygon.js'
import { Line, evenly, toRight } from './Line.js'
import { signalOf } from './rules.js'

const KMH = 1 / 3.6
const LANE = 3.5
/** On a street with two directions a car keeps at least this far from the middle. */
const HALF_GAP = 1.2
/** Room between the junction and a car that waits, and after the junction, beside half of the widest crossing street. */
const [BEFORE, AFTER] = [3, 1.5]
/** A cut takes no more than this share of a street at each end. */
const MOST_CUT = 0.42
/** Streets whose directions differ by less than this do not cross. */
const ALONG = 0.9
/** The cosine of the angle between two streets that leave a junction side by side, and the longest cut for them in metres. */
const [SMALL, LONGEST] = [0.45, 45]
/** Turns sharper than this use the outer lane, as a cosine. */
const TURN = 0.8
/** The front of a car that waits is this far from the way of another one. */
const FREE = 2.1
export const ROUND = 9
/** Nobody turns back where another way is left, as a cosine. The map gives the direction of the last metres only, and a street can bend there. */
const BACK = -0.8
/** Fewer cars than this share do not change to another lane before a junction. */
const FEW = 0.04
/** The bits of a lane that turns left, goes straight on, or turns right, as in the arrows on the asphalt. */
const BIT = [TURNS.left, TURNS.ahead, TURNS.right]
/** In a bend where the lanes of the two directions are nearer to each other than this, two cars have no room. */
const TIGHT = 2.35
/** The same for a sharp bend, where the back of a lorry cuts the corner, and the speed in m/s that makes a bend sharp. */
const [CUTS, SHARP] = [2.8, 5]
/** Cars are slow in the last metres before a junction too. A car that waits there for a bend would block the junction. */
const CLEAR = 20
/** Metres before and after such a bend that belong to it, because a car needs them to be straight. */
const AROUND = 6

const unpack = (deltas) => {
  let [x, z] = deltas
  const points = [[x / 10, z / 10]]
  for (let i = 2; i < deltas.length; i += 2) points.push([(x += deltas[i]) / 10, (z += deltas[i + 1]) / 10])
  return points
}
const lengthOf = (points) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0)
const unit = ([ax, az], [bx, bz]) => {
  const size = Math.hypot(bx - ax, bz - az) || 1
  return [(bx - ax) / size, (bz - az) / size]
}

const pointOn = (points, s) => part(points, s, s + 0.1)[0] ?? points.at(-1)
const distanceToAll = (x, z, points) => Math.min(...points.slice(1).map((p, i) => distanceToSegment(x, z, points[i], p)))

/** The part of a list of points between two distances. */
function part(points, from, to) {
  const out = []
  let s = 0
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const size = Math.hypot(b[0] - a[0], b[1] - a[1])
    const at = (d) => [a[0] + ((b[0] - a[0]) * (d - s)) / size, a[1] + ((b[1] - a[1]) * (d - s)) / size]
    if (size > 1e-6 && s + size > from && s < to) {
      if (!out.length) out.push(at(Math.max(from, s)))
      out.push(at(Math.min(to, s + size)))
    }
    s += size
  }
  return out
}

/** Distance of a lane from the middle of the street. Lane 0 is the one on the right side. */
export function laneOffset({ width, there, back }, way, index) {
  const [mine, others] = way > 0 ? [there, back] : [back, there]
  const lane = Math.min(LANE, width / (mine + others))
  const outer = others ? Math.max(HALF_GAP, width / 2 - lane / 2) : ((mine - 1) * lane) / 2
  return outer - index * lane
}

/** The street network for cars. Lanes and the ways through junctions are made when they are needed first. */
export class Streets {
  constructor({ streets, turns, plans = [], holds = {}, arrows = {} }) {
    Object.assign(this, { holds, arrows })
    this.list = streets.map(([deltas, width, there, back, speed, rank, busy, a, b, decks = []], i) => {
      const points = unpack(deltas)
      const box = [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))]
      return { id: i + 1, points, length: lengthOf(points), width: width / 10, there, back, speed: speed * KMH, rank, busy, a, b, decks, box, gates: [], lanes: new Map() }
    })
    this.turns = turns
    this.junctions = new Map()
    this.ends = new Map()
    for (const s of this.list) for (const [node, points] of [[s.a, s.points], [s.b, s.points.toReversed()]]) if (node >= 0) {
      if (!this.ends.has(node)) this.ends.set(node, [])
      this.ends.get(node).push({ street: s, points, dir: unit(points[0], points[1]) })
    }
    this.plans = plans
    plans.forEach(({ gates }, plan) => gates.forEach(([street, s, stage]) => this.list[Math.abs(street) - 1].gates.push({ way: Math.sign(street), s: s / 10, stage, plan })))
  }

  /** How much of a street belongs to the junction at one of its ends. `points` begin at that end. */
  cut(street, node, points) {
    if (node < 0) return 0
    const dir = unit(points[0], points[1])
    const others = this.ends.get(node).filter((e) => e.points[0] !== points[0] || e.street !== street)
    let half = 0
    for (const { street: other, dir: d } of others) if (Math.abs(d[0] * dir[0] + d[1] * dir[1]) < ALONG) half = Math.max(half, other.width / 2)
    // Streets that leave at a small angle share their first metres.
    const close = others.filter(({ street: o, dir: d }) => o !== street && d[0] * dir[0] + d[1] * dir[1] > SMALL)
    const most = Math.min(LONGEST, street.length * MOST_CUT)
    for (; close.length && half < most; half += 1) {
      const [x, z] = pointOn(points, half)
      if (close.every((o) => distanceToAll(x, z, o.points) > (o.street.width + street.width) * 0.42)) break
    }
    return half
  }

  /** The lanes of one direction, from the right to the left. `id` is negative for traffic against the line of the street. */
  lanes(id) {
    const street = this.list[Math.abs(id) - 1]
    const way = Math.sign(id)
    if (street.lanes.has(way)) return street.lanes.get(way)
    const count = way > 0 ? street.there : street.back
    const points = way > 0 ? street.points : street.points.toReversed()
    const [from, to] = way > 0 ? [street.a, street.b] : [street.b, street.a]
    const most = street.length * MOST_CUT
    const [start, end] = [
      Math.min(most, from < 0 ? 0 : this.cut(street, from, points) + AFTER),
      street.length - Math.min(most, to < 0 ? 0 : this.cut(street, to, points.toReversed()) + BEFORE),
    ]
    const middle = evenly(part(points, start, end))
    const along = (s) => (way > 0 ? s : street.length - s) - start
    const lanes = Array.from({ length: count }, (_, index) => {
      const line = new Line(evenly(toRight(middle, laneOffset(street, way, index))), street.speed)
      const scale = line.length / (end - start)
      return {
        id, index, street, line, from, to, rank: street.rank, busy: street.busy, last: count - 1,
        decks: street.decks.length ? pairs(street.decks).map((d) => d.map((s) => along(s) * scale).sort((a, b) => a - b)) : [],
        gates: street.gates.filter((g) => g.way === way).map((g) => ({ ...g, from: g.s, s: Math.max(3, Math.min(line.length, along(g.s) * scale)) })).sort((a, b) => a.s - b.s),
        cars: [],
      }
    })
    street.lanes.set(way, lanes)
    return lanes
  }

  /** The bends of a lane that cars of one direction at a time can use: { from, to, mine, others } with the cars of both directions that have it. */
  bends(lane) {
    if (lane.bends) return lane.bends
    lane.bends = []
    const { street, line } = lane
    if (!street.there || !street.back || lane.index < lane.last) return lane.bends
    const other = this.lanes(-lane.id).at(-1)
    other.bends = []
    const far = other.line.x.length - 1
    for (let i = 0, open = null; i < line.x.length; i++) {
      // The other lane goes the other way, and the same place is near the same share of its length.
      const isBetween = line.at[i] > CLEAR && line.at[i] < line.length - CLEAR
      const least = isBetween && line.speed[i] < SHARP ? CUTS : TIGHT
      const middle = Math.round(far * (1 - i / (line.x.length - 1 || 1)))
      for (let k = Math.max(0, middle - 12); k <= Math.min(far, middle + 12); k++) {
        if (Math.hypot(other.line.x[k] - line.x[i], other.line.z[k] - line.z[i]) > least) continue
        const [s, t] = [line.at[i], other.line.at[k]]
        if (!open || s - AROUND > open.to) {
          const [mine, others] = [new Set(), new Set()]
          open = { from: s - AROUND, to: s + AROUND, mine, others, twin: { from: t - AROUND, to: t + AROUND, mine: others, others: mine } }
          lane.bends.push(open)
          other.bends.unshift(open.twin)
        }
        open.to = Math.max(open.to, s + AROUND)
        open.twin.from = Math.min(open.twin.from, t - AROUND)
        open.twin.to = Math.max(open.twin.to, t + AROUND)
      }
    }
    return lane.bends
  }

  /** The streets that cars of a direction can go on to: { out, angle, side } with side -1 for the left, 0 for ahead and 1 for the right. */
  #onward(id) {
    const [into, list] = [this.lanes(id), this.turns[this.lanes(id)[0].to] ?? []]
    const all = []
    for (let i = 0; i < list.length; i += 2) if (list[i] === id) {
      const out = this.lanes(list[i + 1])
      const angle = angleOf(into[0], out[0])
      all.push({ out, angle, side: Math.cos(angle) > TURN ? 0 : Math.sign(angle) })
    }
    const usual = all.filter(({ angle }) => Math.cos(angle) > BACK)
    return usual.length ? usual : all
  }

  /**
   * The same with the lanes for each street, as the arrows on the map show them. Nothing when the map has no arrows there,
   * or when they do not fit the streets.
   */
  #arrowsOf(id, onward) {
    const arrows = this.arrows[id]
    if (!arrows || new Set(onward.map((o) => o.side)).size < onward.length) return null
    const lanes = this.lanes(id)
    const list = onward.map((o) => ({ ...o, lanes: lanes.filter(({ index }) => arrows[index] & BIT[o.side + 1]) }))
    return list.every((o) => o.lanes.length) && lanes.every((lane) => list.some((o) => o.lanes.includes(lane))) ? list : null
  }

  /** The share of the cars of a direction that needs each lane at its end. */
  #needs(id) {
    const list = this.#arrowsOf(id, this.#onward(id))
    if (!list) return null
    const needs = this.lanes(id).map((lane) => list.reduce((sum, { out, lanes }) => sum + (lanes.includes(lane) ? (out[0].busy || 0.01) / lanes.length : 0), 0))
    const all = needs.reduce((a, b) => a + b, 0)
    return needs.map((n) => n / all)
  }

  /** How many lanes on the right side nobody comes to, because the right lane of the street before goes to a slip road. */
  #unused(id) {
    const [{ from }] = this.lanes(id)
    const into = (this.turns[from] ?? []).filter((_, i, list) => i % 2 === 0 && list[i + 1] === id)
    if (into.length !== 1) return 0
    const [before, ahead] = [this.lanes(into[0]), aheadOf(this.#onward(into[0]))]
    const at = ahead.findIndex(({ out }) => out[0].id === id)
    if (before.length === 1 || at < 1 || this.arrows[into[0]]) return 0
    return this.lanes(id).length - before.filter((_, k) => forkOf(k, before, ahead) === at).length
  }

  /** The junction with all ways through it. */
  junction(number) {
    if (!this.junctions.has(number)) this.junctions.set(number, this.#build(number))
    return this.junctions.get(number)
  }

  #build(number) {
    const [ways, from] = [[], new Map()]
    const outs = new Map([...new Set(this.turns[number].filter((_, i) => i % 2 === 0))].map((id) => [this.lanes(id), this.#onward(id)]))
    /**
     * Lanes that go straight on to one street. Before arrows the cars change to the lanes that they need there,
     * in such a way that their ways do not cross.
     */
    const goOn = (lanes, out, share = 1) => {
      const beside = besideOf([...outs.keys()].find((into) => into.includes(lanes[0])), out)
      const needs = beside ? null : this.#needs(out[0].id)
      lanes.forEach((lane, k) => {
        if (!needs) return add(lane, out[Math.min(lane.index + beside, Math.max(k, out.length - lanes.length + k), out.length - 1)], 0, share)
        let begin = 0
        needs.forEach((need, i) => {
          const part = Math.min((k + 1) / lanes.length, begin + need) - Math.max(k / lanes.length, begin)
          begin += need
          if (part > FEW) add(lane, out[i], 0, share * part * lanes.length)
        })
      })
    }
    for (const [into, list] of outs) {
      const mapped = this.#arrowsOf(into[0].id, list)
      if (mapped) {
        for (const { out, side, lanes } of mapped) {
          if (!side) goOn(lanes, out, 1 / lanes.length)
          else lanes.forEach((lane, at) => add(lane, side > 0 ? out[Math.min(at, out.length - 1)] : out[Math.max(0, out.length - lanes.length + at)], side, 1 / lanes.length))
        }
        continue
      }
      const ahead = aheadOf(list)
      // Who turns uses the lane on that side. The others go on in their lane, and at a fork the lanes share the streets.
      for (const { out, side } of list) {
        if (side > 0) add(into[0], out[0], side)
        if (side < 0) add(into.at(-1), out.at(-1), side)
      }
      if (ahead.length === 1) {
        // Cars of a lane that joins another one waited for minutes beside a lane that was empty.
        const [{ out }] = ahead
        const empty = Math.max(0, Math.min(into.length - out.length, this.#unused(into[0].id)))
        for (const lanes of [into.slice(0, empty), into.slice(empty)]) if (lanes.length) goOn(lanes, out)
      } else into.forEach((lane, k) => ahead.forEach(({ out }, i) => {
        if (into.length === 1) add(lane, out[i ? out.length - 1 : 0], 0)
        else if (i === forkOf(k, into, ahead)) {
          // Lanes that go to one street stay side by side. In one lane their cars stood in a queue beside an empty lane.
          const mates = into.filter((_, n) => forkOf(n, into, ahead) === i)
          const at = mates.indexOf(lane)
          add(lane, out[i ? Math.max(0, out.length - mates.length + at) : Math.min(at, out.length - 1)], 0)
        }
      }))
    }
    /** Streets that become one street keep their lanes, when it has enough of them. This is the number of lanes on the right side of `into`. */
    function besideOf(into, out) {
      const [ox, oz] = out[0].line.direction(0)
      const joins = [...outs].filter(([, list]) => list.some((o) => o.out === out && !o.side)).map(([lanes]) => {
        const { x, z } = lanes[0].line
        return { lanes, right: x.at(-1) * -oz + z.at(-1) * ox }
      })
      if (joins.reduce((sum, { lanes }) => sum + lanes.length, 0) > out.length) return 0
      const { right } = joins.find(({ lanes }) => lanes === into)
      return joins.reduce((sum, j) => sum + (j.right > right ? j.lanes.length : 0), 0)
    }
    // A lane without a way of its own takes the way of the lane beside it.
    for (const lane of [...from.keys()].flatMap((lane) => this.lanes(lane.id))) if (!from.has(lane)) {
      const [{ to, side }] = from.get(this.lanes(lane.id).filter((l) => from.has(l)).sort((a, b) => Math.abs(a.index - lane.index) - Math.abs(b.index - lane.index))[0])
      add(lane, to, side)
    }
    // At a red light a car stops at the light. When it had to wait farther back for the others, it drove on without looking at them.
    for (const lane of from.keys()) lane.hold ??= Math.min(Math.max(holdOf(lane, ways), this.holds[`${lane.id},${lane.index}`] ?? 0), lane.line.length - (signalOf(lane)?.s ?? 0))
    return { number, ways, from }

    function add(a, b, side, share = 1) {
      const line = curve(a.line, b.line, Math.min(a.street.speed, b.street.speed))
      const way = { junction: number, from: a, to: b, side, share, angle: angleOf(a, b), line, dir: a.line.direction(1), rank: a.rank, cars: [], foes: null, decks: [], gates: [] }
      if (a.decks.some(([, e]) => e > a.line.length - 1) && b.decks.some(([s]) => s < 1)) way.decks.push([0, line.length])
      ways.push(way)
      if (!from.has(a)) from.set(a, [])
      from.get(a).push(way)
    }
  }
}

/** The streets that go straight on, from the right to the left. */
const aheadOf = (onward) => onward.filter((o) => !o.side).sort((a, b) => b.angle - a.angle)
/** The street that lane k takes where several ones go straight on. */
const forkOf = (k, into, ahead) => Math.round((k * (ahead.length - 1)) / (into.length - 1))

/** The turn from one lane to another, positive to the right. */
function angleOf(a, b) {
  const [d, e] = [a.line.direction(1), b.line.direction(0)]
  return Math.atan2(d[0] * e[1] - d[1] * e[0], d[0] * e[0] + d[1] * e[1])
}

/** How far before the end of its lane a car waits, because cars from other lanes need the last metres. */
function holdOf({ line }, ways) {
  const others = ways.filter((w) => w.from.line !== line && !(w.to.street === w.from.street))
  const isClear = (x, z) => others.every((w) => {
    for (let i = 0; i < w.line.x.length; i += 2) if (Math.abs(w.line.x[i] - x) < FREE && Math.hypot(w.line.x[i] - x, w.line.z[i] - z) < FREE) return false
    return true
  })
  const most = Math.min(20, line.length - 2)
  let hold = 0
  while (hold < most && !isClear(...line.pointAt(line.length - hold - 0.9))) hold += 1
  return hold
}

const pairs = (list) => list.flatMap((v, i) => (i % 2 ? [] : [[v, list[i + 1]]]))

/** A soft curve from the end of one lane to the start of another. */
function curve(a, b, limit) {
  const n = a.x.length
  const [p, q] = [[a.x[n - 1], a.z[n - 1]], [b.x[0], b.z[0]]]
  const [d, e] = [a.direction(1), b.direction(0)]
  const away = Math.hypot(q[0] - p[0], q[1] - p[1])
  const cross = d[0] * e[1] - d[1] * e[0]
  let [h, k] = [away / 3, away / 3]
  if (Math.abs(cross) > 0.2) {
    // Handles of 0.55 of the way to the corner make nearly a circle.
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]]
    const [s, t] = [(dx * e[1] - dz * e[0]) / cross, (dx * d[1] - dz * d[0]) / cross]
    if (s > 0.5 && t < -0.5) [h, k] = [Math.min(away, s * 0.6), Math.min(away, -t * 0.6)]
    else [h, k] = [away * 0.4, away * 0.4]
  }
  const points = Array.from({ length: Math.max(4, Math.ceil(away)) + 1 }, (_, i, list = Math.max(4, Math.ceil(away))) => {
    const t = i / list
    const u = 1 - t
    const [w0, w1, w2, w3] = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3]
    return [0, 1].map((c) => w0 * p[c] + w1 * (p[c] + d[c] * h) + w2 * (q[c] - e[c] * k) + w3 * q[c])
  })
  return new Line(evenly(points), limit)
}
