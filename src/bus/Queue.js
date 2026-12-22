import { closestOnSegment, distanceToSegment } from '../geo/polygon.js'
import { BRAKE, CHANGE, NEXT_LANE, STEP, pointAt, valueAt } from './Track.js'
import { beside, placeAt } from './place.js'

const CELL = 64
/** Free room between the sides of two vehicles, and in front of a vehicle that stops. */
/** A bus waits this long for people who can step aside, in seconds. */
const PATIENCE = 5
const [SIDE_ROOM, GAP] = [0.25, 2]
const DETOUR_ROOM = 0.1
/** Whoever gives way stops a little farther off than the other one needs. */
const MEETING = 0.35
/** Behind a vehicle that waits by its own will there is room to drive around it. */
const AROUND = 12
/** Points along the way ahead are tested this often, in metres. */
const PROBE = 1.5
/** How far the way ahead is tested beyond the distance that the vehicle needs to stop. */
const LOOK = 14
/** A vehicle that would have to brake harder than this does not give way, in m/s². */
const HARD = 2.5
/** The way of a car that crosses is tested for these times ahead, in seconds. */
const CROSSES = [1, 2.2]
const BUS_LENGTH = 12

/**
 * Keeps vehicles apart. A vehicle is { track, s, v, size, place, detour, standing, stops, goesOn, id }: `s` is the place of its front axle,
 * `place` comes from placeAt(), `standing` tells that it waits by its own will,
 * `stops` that it will do so in the next metres, and `goesOn` that it will not.
 * Obstacles are circles { x, z, r }, for example the player.
 */
export class Queue {
  cells = new Map()
  /** Who waits for whom where two ways meet: vehicle to a set of vehicles. A choice stays until they have passed. */
  waits = new Map()
  obstacles = []
  /** Cars { place, size, v, detour, onDeck, room, pointAt(distance) }. They look out for the vehicles themselves, and only their bodies count here. */
  guests = []

  /** Call after the vehicles moved. */
  sort(vehicles) {
    this.cells.clear()
    for (const v of vehicles) {
      const key = this.#key(v.place.x, v.place.z)
      if (!this.cells.has(key)) this.cells.set(key, [])
      this.cells.get(key).push(v)
    }
  }

  #key(x, z) {
    return Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)
  }

  /** Vehicles whose middle is at most `reach` metres away. */
  near(x, z, reach) {
    const out = []
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) for (let k = Math.floor((z - reach) / CELL); k <= Math.floor((z + reach) / CELL); k++) {
      for (const v of this.cells.get(i * 65536 + k) ?? []) if (Math.hypot(v.place.x - x, v.place.z - z) <= reach) out.push(v)
    }
    return out
  }

  /** Free metres before the front of a vehicle, and what is there: { room, by }. */
  ahead(vehicle) {
    const { track, s, v, size, place, detour } = vehicle
    const look = (v * v) / (2 * BRAKE) + LOOK
    let best = { room: Infinity, by: null }
    const waitedFor = this.waits.get(vehicle)
    this.waits.delete(vehicle)
    const block = (room, by) => {
      if (room < best.room) best = { room, by }
    }
    const others = this.near(place.x, place.z, look + 34).filter((o) => o !== vehicle)
    // People step aside for a bus that waited, because some of them stand on the road and talk.
    if (vehicle.blocked > PATIENCE) vehicle.insistsUntil = s + 15
    const insists = s < (vehicle.insistsUntil ?? 0)
    const obstacles = this.obstacles.filter((o) => Math.hypot(o.x - place.x, o.z - place.z) < look + 12 && !(o.yields && insists))
    const guests = this.guests.filter((g) => Math.abs(g.place.x - place.x) < look + 14 && Math.abs(g.place.z - place.z) < look + 14 && !this.#isBelow(vehicle, g))
    if (!others.length && !obstacles.length && !guests.length) return best
    // The whole body counts and not only the front, because the back of a long vehicle cuts the corner.
    const way = []
    for (let d = 0; d <= look; d += PROBE) way.push(bodyOf({ size, place: placeAt(track, s + d, detour) }))
    for (const o of obstacles) {
      const i = firstBelow(way, ([nose, tail]) => distanceToSegment(o.x, o.z, nose, tail), o.r + size.width / 2 + SIDE_ROOM)
      if (i >= 0) block(i * PROBE - GAP, o)
    }
    for (const guest of guests) {
      const body = bodyOf(guest)
      // The back of the vehicle swings out in a turn, and a car beside it counts too.
      if (guest.squeezes || (body[0][0] - place.x) * place.dx + (body[0][1] - place.z) * place.dz < -size.wheelbase) continue
      const along = guest.place.dx * place.dx + guest.place.dz * place.dz
      const reach = (size.width + guest.size.width) / 2 + SIDE_ROOM
      // A car in front that drives away needs some metres to stop too.
      const credit = along > 0.7 ? (guest.v * guest.v) / 5 : 0
      const i = firstBelow(way, (mine) => between(mine, body), reach)
      if (i >= 0) block(i * PROBE - GAP + (i * PROBE > 6 ? credit : 0), guest)
      else if (guest.v > 0.5 && guest.pointAt && along > -0.7) {
        // A car that crosses or changes to this lane goes on, and the vehicle waits until it is through.
        const last = guest.pointAt(0)
        for (const seconds of CROSSES) {
          const next = guest.pointAt(Math.min(guest.v * seconds, guest.room))
          const k = firstBelow(way, (mine) => between(mine, [next, last]), reach)
          if (k < 0) continue
          block(Math.max(0, k * PROBE - GAP), guest)
          break
        }
      }
    }
    for (const other of others) {
      const reach = (size.width + other.size.width) / 2 + (detour ? DETOUR_ROOM : SIDE_ROOM)
      const body = bodyOf(other)
      // Of two vehicles side by side, the one whose front is behind waits.
      const [[mx, mz]] = way[0]
      const ahead = (body[0][0] - mx) * place.dx + (body[0][1] - mz) * place.dz
      // On the way back to its lane, the one that drives around others also waits for them.
      if (ahead < (detour && other.by !== vehicle ? -BUS_LENGTH : 0) && place.dx * other.place.dx + place.dz * other.place.dz > 0.3) continue
      const i = firstBelow(way, (mine) => between(mine, body), reach)
      if (i >= 0) block(i * PROBE - (other.stops && !detour && vehicle.goesOn ? AROUND : GAP), other)
      if (!other.standing && this.#givesWay(vehicle, way, other, reach + MEETING, waitedFor)) block(this.meeting * PROBE - GAP, other)
    }
    return best
  }

  /**
   * A detour around a vehicle that stands in the way of another one, or null when the lane beside it is not free.
   * `until` is the place on the track where the vehicle must be back.
   */
  around(vehicle, standing, until) {
    const { track, s, size } = vehicle
    const from = s + 0.5
    const others = this.near(vehicle.place.x, vehicle.place.z, 130).filter((o) => o !== vehicle)
    const nose = Math.max(...others.filter((o) => o.standing).map((o) => (o === standing || this.#isOn(track, s, o) ? this.#noseOf(o, track, s) : 0)))
    const to = nose + size.wheelbase + CHANGE + 2
    if (!nose || to > until - size.wheelbase || to - from > 90) return null
    const detour = { from, to }
    for (let d = from; d < to; d += PROBE * 2) {
      if (track.left[Math.round(d / STEP)] < NEXT_LANE + size.width / 2) return null
    }
    const guests = this.guests.filter((g) => Math.hypot(g.place.x - vehicle.place.x, g.place.z - vehicle.place.z) < 130 && !this.#isBelow(vehicle, g))
    // Behind the detour there must be room, or the vehicle stops beside the one that it passes.
    for (let d = to; d < to + 24; d += PROBE * 2) {
      const [x, z] = pointAt(track, d)
      if (guests.some((g) => g.v < 5 && Math.hypot(g.place.x - x, g.place.z - z) < size.width)) return null
    }
    for (let d = s + size.front + PROBE; d < to + size.front; d += PROBE) {
      const [x, z] = pointAt(track, d, detour)
      // A car that comes on the other lane gets there in the next seconds.
      for (const { place, size: { width }, v } of guests) {
        const end = [place.x + place.dx * (3 + v * 7), place.z + place.dz * (3 + v * 7)]
        if (distanceToSegment(x, z, [place.x - place.dx * 2, place.z - place.dz * 2], end) < (size.width + width) / 2 + DETOUR_ROOM) return null
      }
      for (const other of others) {
        const reach = (size.width + other.size.width) / 2 + DETOUR_ROOM
        const [head, tail] = bodyOf(other)
        const [cx, cz] = closestOnSegment(x, z, head, tail)
        if (Math.hypot(x - cx, z - cz) < reach) return null
        // Somebody who comes towards the detour, or from behind in that lane, goes first.
        if (!other.standing && other.v > 0.5) for (let e = 0; e < 70; e += 4) {
          const [ox, oz] = pointAt(other.track, other.s + e, other.detour)
          if (Math.hypot(x - ox, z - oz) < reach && !this.#isOn(track, s, other)) return null
        }
      }
    }
    return detour
  }

  isFreeBehind(vehicle) {
    const { track, s, size, detour, place } = vehicle
    if (s < size.wheelbase + size.rear + 2) return false
    const body = bodyOf({ size, place: placeAt(track, s - 2, detour) })
    const [, tail] = body
    return !this.near(place.x, place.z, 30).some((o) => o !== vehicle && o !== vehicle.by && between(body, bodyOf(o)) < size.width + SIDE_ROOM)
      && !this.guests.some((g) => Math.hypot(g.place.x - tail[0], g.place.z - tail[1]) < 7)
      && !this.obstacles.some((o) => Math.hypot(o.x - tail[0], o.z - tail[1]) < 4)
  }

  /** True while somebody drives around vehicles that stand here. */
  isPassed(vehicle) {
    return this.near(vehicle.place.x, vehicle.place.z, 26).some((o) => o !== vehicle && o.detour && o.blocked < 3)
      || this.guests.some((g) => g.detour && g.blocked < 3 && Math.hypot(g.place.x - vehicle.place.x, g.place.z - vehicle.place.z) < 22)
  }

  /** True for a car that crosses above or below. */
  #isBelow({ track, s, place }, guest) {
    return valueAt(track.deck, s) > 0.5 !== Boolean(guest.onDeck) && Math.abs(guest.place.dx * place.dx + guest.place.dz * place.dz) < 0.7
  }

  /** The place on a track beside the front of another vehicle, or 0 when it is far from the track. */
  #noseOf(other, track, s) {
    const [[x, z]] = bodyOf(other)
    let best = { d: 2.2, at: 0 }
    for (let at = s; at < s + 80; at += 1) {
      const [px, pz] = pointAt(track, at)
      const d = Math.hypot(px - x, pz - z)
      if (d < best.d) best = { d, at }
    }
    return best.at
  }

  /** True for a vehicle that stands or drives ahead in the same lane. */
  #isOn(track, s, other) {
    return this.#noseOf(other, track, s) > 0
  }

  /** Two ways that cross or join: the vehicle that gets there later waits. */
  #givesWay(vehicle, way, other, reach, waitedFor) {
    // Longer than the way of the first vehicle, or it would wait inside a narrow bend that the other one still needs.
    const look = (other.v * other.v) / (2 * BRAKE) + LOOK * 3
    const theirs = []
    for (let d = 0; d <= look; d += PROBE) theirs.push(bodyOf({ size: other.size, place: placeAt(other.track, other.s + d, other.detour) }))
    let [mine, their] = [way.length, theirs.length]
    way.forEach((a, i) => theirs.forEach((b, k) => {
      if (i >= mine && k >= their) return
      if (Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) > 17 || between(a, b) >= reach) return
      mine = Math.min(mine, i)
      their = Math.min(their, k)
    }))
    if (mine === way.length) return false
    const late = (v, d) => (v.v * v.v) / (2 * HARD) > d
    const [a, b] = [late(vehicle, mine * PROBE), late(other, their * PROBE)]
    const time = (v, d) => d / Math.max(v.v, 3)
    const [ta, tb] = [time(vehicle, mine * PROBE), time(other, their * PROBE)]
    const first = a !== b ? a : Math.abs(ta - tb) > 0.3 ? ta < tb : vehicle.id < other.id
    if (this.waits.get(other)?.has(vehicle) || (first && !waitedFor?.has(other))) return false
    this.meeting = mine
    this.waits.set(vehicle, (this.waits.get(vehicle) ?? new Set()).add(other))
    return true
  }
}

/** Smallest distance between the middle lines of two vehicles, tested at three points of each. */
function between(a, b) {
  let least = Infinity
  for (const [[p, q], [from, to]] of [[a, b], [b, a]]) for (const t of [0, 0.5, 1]) {
    least = Math.min(least, distanceToSegment(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, from, to))
  }
  return least
}

/** First step on the way that comes too near. Something that is near already and gets no nearer does not count. */
function firstBelow(way, distance, reach) {
  const now = distance(way[0])
  const i = way.findIndex((body, k) => {
    const d = distance(body)
    return k > 0 && d < reach && (d < now - 0.02 * k || d < 0.1)
  })
  return i > 0 && now < reach ? 0 : i
}

/** Two points on the middle line of a vehicle. A circle of half its width around each of them ends at its front and its back. */
export function bodyOf({ place, size }) {
  const [half, length] = [size.width / 2, size.wheelbase / 2]
  return [beside(place, 0, -length - size.front + half), beside(place, 0, length + size.rear - half)]
}
