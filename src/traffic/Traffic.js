import { bodyOf } from '../bus/Queue.js'
import { placeAt } from '../bus/place.js'
import { valueAt } from '../bus/Track.js'
import { distanceToSegment } from '../geo/polygon.js'
import { rng } from '../random.js'
import { createLook } from '../vehicles/types.js'
import { ASIDE, CHANGE, Car } from './Car.js'
import { ROUND } from './Streets.js'
import { TURNS, foesOf, isFree, isTight, signalOf } from './rules.js'

/** Cars come into being in a ring of this width in front of the end of the sight, where the fog hides them, in metres. */
export const RING = 80
/** They leave this far behind the end of the sight. */
const GONE = 30
/** A car that stood too long leaves from this share of the sight on. */
const DISTANT = 0.69
const MOST = 140
/** A change of place that is no walk and no flight. */
const JUMP = 90
/** Seconds between two looks of a car, and between two counts of the cars. */
const [LOOK, COUNT] = [0.1, 0.5]
const EVERY = 12
/** Milliseconds of a frame for the streets that come into reach, and for the cars of a place that the player has just come to. */
const [BUDGET, FILLING] = [1, 3]
/** Cars drive this long before the player sees a new place. */
const WARM = 6
/** Streets this far beyond the sight are prepared, in metres. */
const SOON = 80
const SIDE = 0.25
const PROBE = 1.5
/** A lorry needs a street of this width. */
const WIDE = 6.4
/** A car that stood this long leaves when nobody sees it, and the others let in one that waits at a junction. */
const [STUCK, BOLD] = [70, 14]
/** Drivers who can still stop let in a car that waited this long at a junction, in seconds. Without this a steady stream of cars let nobody in for minutes. */
const LONG = 30
/** On a roundabout a driver takes another exit after this time, in seconds. */
const TURN_OFF = 20
/** Seconds until a car gives way to a bus that it blocks. */
const FACE_TO_FACE = 4
/** Seconds that it waits then. */
const WAIT = 7
const ROOM_TO_TURN = 5.5
/** A bus that can start counts as one with this speed, in m/s. */
const STARTS = 3
/** Two lorries leave room for each other in the last metres before a junction, and this much between them. */
const [BEFORE_TURN, APART] = [30, 0.5]
/** More room behind a bus that turns, in metres. */
const SWING = 1.5
/** Steps along the street, when a car looks for others before it drives around a bus, in metres. */
const TRAIL = 6
/** Seconds that a car has to start then. */
const START = 0.25
/** No car comes into being this near to one that drives around a bus, in metres. */
const PASSES = 110
/** People step aside for a car that waited for them, in seconds. */
const PATIENCE = 5
/** A car lets people cross when it does not have to brake harder than this, in m/s². */
const POLITE = 2.6
/** A car whose front is this near to the way of the people is on the crossing already, in metres. */
const ON_CROSSING = 0.7

/**
 * The cars around the player. `guests` are other vehicles { place, size, v } that the cars keep away from,
 * for example a car that the player drives.
 */
export class Traffic {
  cars = []
  guests = []
  buses = []
  obstacles = []
  /** Parts of crossings { a, b, asks } that people use, or where they ask to cross. Cars that can stop let them go first. */
  claims = []
  ids = 0
  counted = 0
  spots = []

  /** Nobody sees a car beyond `sight` metres. `now` is a clock in milliseconds for the time limits of a frame. */
  constructor(streets, signals, { seed = 24, density = 1, sight = 480, now = () => performance.now() } = {}) {
    Object.assign(this, { streets, signals, density, sight, now, random: rng(seed) })
  }

  #survey(x, z) {
    for (const _ of this.#surveying(x, z));
  }

  /** Finds the lanes and junctions within reach in small steps. The first call at a place builds them. */
  *#surveying(x, z) {
    this.surveyed = [x, z]
    this.spots = []
    this.wanted = 0
    const reach = this.sight
    for (const street of this.streets.list) {
      const [x0, x1, z0, z1] = street.box
      if (x < x0 - reach || x > x1 + reach || z < z0 - reach || z > z1 + reach ) continue
      for (const id of street.back ? [street.id, -street.id] : [street.id]) for (const lane of this.streets.lanes(id)) {
        const { line } = lane
        for (let s = Math.min(8, line.length / 2); s < line.length - 6; s += EVERY) {
          line.pointAt(s, at)
          const away = Math.hypot(at[0] - x, at[1] - z)
          if (away < reach) this.spots.push({ lane, s, away, x: at[0], z: at[1], share: (street.busy * this.density * EVERY) / 1000 })
        }
        yield
      }
    }
    this.ring = this.spots.filter((p) => p.away > this.sight - RING)
  }

  /** Steps that build the streets around a place, for a page that must not stop. */
  *prepare(x, z) {
    const reach = this.sight + SOON
    for (const street of this.streets.list) {
      const [x0, x1, z0, z1] = street.box
      if (x < x0 - reach || x > x1 + reach || z < z0 - reach || z > z1 + reach) continue
      for (const id of street.back ? [street.id, -street.id] : [street.id]) this.streets.lanes(id)
      for (const n of [street.a, street.b]) if (n >= 0 && !this.streets.junctions.has(n)) {
        const junction = this.streets.junction(n)
        yield
        for (const way of junction.ways) foesOf(way, junction)
        yield
      }
    }
  }

  /** Fills the streets around a place at once. */
  fill(x, z) {
    for (const _ of this.filling(x, z));
  }

  /** The same in small steps, for a page that must not stop. */
  *filling(x, z) {
    this.at = [x, z]
    for (const car of this.cars) this.#remove(car)
    this.cars = []
    this.work = null
    yield
    yield* this.#surveying(x, z)
    for (const spot of this.spots) if (this.cars.length < MOST && spot.away > 14 && this.random() < spot.share && this.#add(spot)) yield
    for (let t = 0; t < WARM; t += LOOK) {
      // The buses stand still in this time.
      const { buses } = this
      this.buses = buses.map((bus) => ({ ...pick(bus), v: 0 }))
      this.#tick(LOOK)
      this.buses = buses
      yield
    }
  }

  /** Call once per frame with the place of the camera. */
  update(dt, x, z) {
    const isJump = !this.at || Math.hypot(this.at[0] - x, this.at[1] - z) > JUMP
    this.at = [x, z]
    if (!this.#arrive(isJump)) return
    for (let left = dt; left > 1e-6; left -= LOOK) this.#tick(Math.min(LOOK, left))
    const end = this.now() + BUDGET
    while (this.work && this.now() < end) if (this.work.next().done) this.work = null
    if ((this.counted += dt) < COUNT) return
    this.counted = 0
    if (Math.hypot(this.surveyed[0] - x, this.surveyed[1] - z) > 20) {
      this.#survey(x, z)
      this.work = this.prepare(x, z)
    }
    this.cars = this.cars.filter((car) => {
      const away = Math.hypot(car.place.x - x, car.place.z - z)
      const ends = car.piece.to < 0 && car.piece.line.length - car.s < 8
      if (away < this.sight + GONE && !ends && !(car.blocked > STUCK && away > this.sight * DISTANT)) return true
      this.#remove(car)
      return false
    })
    const has = this.cars.filter(({ place }) => Math.hypot(place.x - x, place.z - z) > this.sight - RING).length
    const wants = this.ring.reduce((sum, p) => sum + p.share, 0)
    for (let n = has, tries = 0; n < wants && tries < 30 && this.cars.length < MOST; tries++) {
      const spot = this.#pick(wants)
      if (spot && this.#add(spot)) n++
    }
  }

  /**
   * Fills a new place over some frames, because all cars at once made a frame late. Nobody sees or meets the cars before the last step.
   * Returns whether the cars are there.
   */
  #arrive(isJump) {
    if (isJump) {
      this.cars = this.hidden ?? this.cars
      this.hidden = []
      this.arriving = this.filling(...this.at)
      // The first frame at a new place has enough other work.
      this.arriving.next()
      this.cars = []
      return false
    }
    if (!this.arriving) return true
    this.cars = this.hidden
    const end = this.now() + FILLING
    while (this.arriving && this.now() < end) if (this.arriving.next().done) this.arriving = null
    this.hidden = this.arriving ? this.cars : null
    if (this.arriving) this.cars = []
    return !this.arriving
  }

  #pick(sum) {
    let left = this.random() * sum
    return this.ring.find((p) => (left -= p.share) < 0)
  }

  #add({ lane, s, x, z }) {
    const look = createLook(this.random)
    if (look.type === 'lorry' && lane.street.width < WIDE) return false
    if (lane.cars.some((c) => Math.abs(c.on(lane) - s) < 18) || this.#near(x, z, 9).length) return false
    if ([...this.buses, ...this.guests].some((b) => Math.hypot(b.place.x - x, b.place.z - z) < 22)) return false
    // A car that drives around a bus can not go back before one that appears in front of it.
    if (this.cars.some((c) => c.aside && Math.hypot(c.place.x - x, c.place.z - z) < PASSES)) return false
    const car = new Car(++this.ids, look, lane, s, 0.88 + this.random() * 0.2)
    car.v = lane.line.speedAt(s) * 0.8
    car.plan(this.#choose)
    this.cars.push(car)
    return true
  }

  #near(x, z, reach) {
    return this.cars.filter(({ place }) => Math.abs(place.x - x) < reach && Math.abs(place.z - z) < reach)
  }

  #remove(car) {
    for (const piece of new Set(car.path)) car.leave(piece)
  }

  /** Busy streets get more of the cars that come to a junction. */
  #choose = (lane, car) => {
    if (lane.to < 0) return null
    let ways = this.streets.junction(lane.to).from.get(lane) ?? []
    // Some streets come back to their own junction. Cars that drove around them again and again let nobody else in.
    if (ways.some((w) => w.to.street !== lane.street)) ways = ways.filter((w) => w.to.street !== lane.street)
    if (lane.rank !== ROUND) car.round = []
    else {
      car.round.push(lane.street)
      const out = ways.filter((w) => this.#leadsOut(w.to, car.round))
      if (out.length) ways = out
    }
    if (car.type === 'lorry' && ways.some((w) => w.to.street.width >= WIDE)) ways = ways.filter((w) => w.to.street.width >= WIDE)
    const weight = (w) => (w.to.busy || 0.01) * w.share
    let left = this.random() * ways.reduce((sum, w) => sum + weight(w), 0)
    return ways.find((w) => (left -= weight(w)) < 0) ?? ways[0]
  }

  /** Whether a car can leave a roundabout from this lane before it comes to the streets in `seen` again. Cars that drove around filled the small ones. */
  #leadsOut(lane, seen) {
    if (lane.rank !== ROUND) return true
    return !seen.includes(lane.street) && (this.streets.junction(lane.to).from.get(lane) ?? []).some((w) => this.#leadsOut(w.to, [...seen, lane.street]))
  }

  #tick(dt) {
    this.time = (this.time ?? 0) + dt
    this.#watchBuses()
    for (const car of this.cars) {
      if ((car.looks = (car.looks ?? (car.id % 6) * (LOOK / 6)) - dt) > 1e-6) continue
      car.looks += LOOK
      this.#look(car)
    }
    for (const car of this.cars) car.step(dt)
  }

  /** The bodies of the buses now and in the next seconds. */
  #watchBuses() {
    this.big = this.buses.map((bus) => {
      const now = bodyOf(bus)
      const ways = []
      // The bus looked at its light a moment ago. A car that turned left went before it in the moment when both lights changed.
      const waitsForLight = bus.gateRoom === 0 && (!bus.gate || this.signals.stops(bus.gate))
      const canStart = !bus.by && !waitsForLight && !(bus.gateRoom > 0 && bus.gateRoom < Infinity)
      const pace = canStart ? Math.max(bus.v, STARTS) : bus.v
      if (!bus.standing) for (let d = 3; d < Math.min(80, 10 + pace * 6.5); d += 3) ways.push({ d, body: bodyOf({ size: bus.size, place: placeAt(bus.track, bus.s + d, bus.detour) }) })
      return { bus, now, ways, waitsForLight, onDeck: valueAt(bus.track.deck, bus.s) > 0.5 }
    })
  }

  #look(car) {
    car.plan(this.#choose)
    const { path, k, size } = car
    const horizon = (car.v * car.v) / 3 + 22
    let limit = path[k].line.speedAt(car.s) * car.pace
    for (let i = k + 1, d = path[k].line.length - car.s; i < path.length && d < horizon; d += path[i++].line.length) {
      limit = Math.min(limit, Math.sqrt(path[i].line.speed[0] ** 2 + 2 * 1.9 * Math.max(0, d)))
    }
    car.begin(limit)
    if (car.needs && car.blocked > TURN_OFF && car.piece.rank === ROUND) this.#turnOff(car)
    car.needs = car.heldBy = null
    // Who can not use the right to go leaves it to others.
    if (car.blocked > 2) car.giveBack()
    this.#followLane(car, horizon)
    this.#obey(car, horizon)
    this.#avoid(car, Math.min(horizon, 42))
    this.#makeWay(car)
    // Others can come while the car can not start.
    if (car.aside && car.blocked > 0 && this.time - car.aside.since > START && car.driven - car.aside.from < 1) car.aside = null
    if (car.aside) this.#comeBack(car)
    // Beside the bus it can not go back any more, and lets them pass first.
    if (car.aside && car.blocked > 0 && (this.#joins(car, car.aside.beside) || (car.aside.oncoming && this.#meets(car)))) car.halt(0)
    if (size && car.by?.standing && !car.aside && car.blocked > 1.5) this.#passBus(car)
  }

  /** Takes another way out of a roundabout. In a full one each car waits for the next one, and nobody could drive again. */
  #turnOff(car) {
    const { path, k, piece } = car
    if (!piece.street) return
    const others = this.streets.junction(piece.to).from.get(piece).filter((w) => w !== path[k + 1] && w.to.rank !== ROUND && (car.type !== 'lorry' || w.to.street.width >= WIDE))
    if (!others.length) return
    path.splice(k + 1, Infinity, others[0], others[0].to)
    car.plan(this.#choose)
  }

  /** The car in front on the same path, and cars that turn off to another side. */
  #followLane(car, horizon) {
    const { path, k } = car
    for (let i = k, d = -car.s; i < path.length && d < horizon; d += path[i++].line.length) {
      const piece = path[i]
      let [best, first] = [Infinity, null]
      for (const c of piece.cars) if (c !== car) {
        const at = c.on(piece)
        if (at + d > 0 && at < best) [best, first] = [at, c]
      }
      if (piece.foes) for (const { way, until, sibling } of piece.foes) if (sibling) for (const c of way.cars) {
        const at = c.on(way)
        if (at + d > 0 && at - c.back < until && at < best) [best, first] = [at, c]
      }
      if (!first) continue
      car.follow(best + d - first.back - car.size.front, first.v)
      return
    }
  }

  /** Red lights and the rules at junctions. */
  #obey(car, horizon) {
    const { path, k } = car
    const { front } = car.size
    for (let i = k, d = -car.s; i < path.length && d < horizon; d += path[i++].line.length) {
      const piece = path[i]
      for (const gate of piece.gates) {
        const gap = d + gate.s - front
        if (gap < -0.8 || !this.signals.stops(gate)) continue
        // Who can not stop any more drives on, but not into a light that has been red for long.
        if (gap < (car.v * car.v) / 7 - 0.5 && this.signals.light(gate) === 'amber') continue
        // It keeps the right for the junctions before this light. Without it nobody saw the car there.
        car.giveBack(i + 1)
        return car.halt(Math.max(0, gap))
      }
      const stop = piece.street && this.#stopsAtBend(car, piece, d)
      if (stop) return car.halt(stop.gap)
      const way = path[i + 1]
      if (piece.to < 0 || !way || way.granted?.has(car)) continue
      if (!way.junction && way.junction !== 0) continue
      const end = piece.line.length - (piece.hold ?? 0)
      const behind = car.type === 'lorry' ? this.#endOfLorry(car, piece, way) : Infinity
      if (behind < end) return car.halt(Math.max(0, d + behind - front))
      const gap = d + end - front
      // Only the first car at the line asks, or one behind a car that is already leaving.
      const isBehind = piece.cars.some((c) => c !== car && c.v < 3 && c.on(piece) < piece.line.length && c.on(piece) > -d)
      if (i === k && gap < -front - 2) continue
      if (gap < (car.v * car.v) / 3.4 + 7 && !isBehind && this.#enter(car, i + 1, Math.max(0, gap))) continue
      if (i > k || gap > -1) return car.halt(Math.max(0, gap))
    }
  }

  /**
   * The place on a lane where a lorry waits behind one on the next lane, when one of the two turns off to its own side.
   * The back of it swings out to the other lane, and there is no room for two lorries.
   */
  #endOfLorry(car, lane, way) {
    const lanes = this.streets.lanes(lane.id)
    const mine = car.on(lane)
    let end = Infinity
    for (const side of [1, -1]) for (const c of lanes[lane.index + side]?.cars ?? []) {
      const beside = lanes[lane.index + side]
      const at = c.on(beside)
      if (c.type !== 'lorry' || at < mine || (at === mine && c.id > car.id) || at < beside.line.length - BEFORE_TURN) continue
      if (way.angle * side > TURNS || (c.next(beside)?.angle ?? 0) * side < -TURNS) end = Math.min(end, at - c.back - APART)
    }
    return end
  }

  /** In a bend without room for two cars the first direction goes, and the other one waits before it. `d` is the way to the start of the lane. */
  #stopsAtBend(car, lane, d) {
    for (const { from, to, mine, others } of this.streets.bends(lane)) {
      if (d + to + car.back < 0) mine.delete(car)
      else if (!mine.has(car)) {
        const gap = d + from - car.size.front
        if (gap > (car.v * car.v) / 3.4 + 7) return null
        if (gap > -0.8 && others.size) return { gap: Math.max(0, gap) }
        mine.add(car)
      }
    }
    return null
  }

  /** Asks for the way path[i], and for the next ones when there is no room for the car between the junctions. */
  #enter(car, i, distance) {
    const asked = []
    for (let d = distance; ; ) {
      const [way, lane] = [car.path[i], car.path[i + 1]]
      const junction = this.streets.junction(way.junction)
      if (this.#letsIn(car, way, junction, d)) return false
      if (!this.#isFreeOfBuses(car, way, d)) return false
      car.needs = way
      if (!isFree(car, way, junction, d, this.#isStopped) && !(car.blocked > BOLD && !isTight(car, way, 2) && this.#isLetIn(car, way, junction))) return false
      if (isFull(lane, car)) return false
      car.needs = null
      // A roundabout that is full would stop for good, because everybody in it waits for the next one.
      if (lane.rank === ROUND && car.piece.rank !== ROUND && this.#near(way.line.x[0], way.line.z[0], 55).filter((c) => c.v < 1 && c.piece.rank === ROUND).length > 2) return false
      asked.push(way)
      d += way.line.length + lane.line.length
      if (lane.line.length > car.length + 1 + (lane.hold ?? 0) || lane.to < 0 || !car.path[i + 2] || asked.length > 3) break
      const gate = lane.gates.at(-1)
      if (gate && this.signals.stops(gate)) return false
      i += 2
    }
    for (const way of asked) (way.granted ??= new Set()).add(car)
    return true
  }

  /** Whether a car stops for one that waited long to cross its way, or that needs the next free place on the same lane. */
  #letsIn(car, way, junction, distance) {
    // On a roundabout nobody stops for the cars that come in, because it would fill up.
    if (car.piece.rank === ROUND || distance < (car.v * car.v) / 7) return false
    const waiting = this.cars.filter((c) => c.needs && c.blocked > Math.max(LONG, car.blocked) && (c.needs.to === way.to || !isFull(c.needs.to, c)))
    return waiting.length > 0 && foesOf(way, junction).some((f) => !f.sibling && waiting.some((c) => c.needs === f.way))
  }

  /** After a long wait others let a car in, when they can still stop without hard braking, or when they stand because this car is in the way. */
  #isLetIn(car, way, junction) {
    const others = foesOf(way, junction).filter((f) => !f.sibling).flatMap(({ way: other, until }) => [...(other.granted ?? [])].filter((c) => c !== car && c.on(other) - c.back < until).map((c) => [other, c]))
    const held = this.cars.filter((c) => c.v < 0.1 && c.avoids.includes(car))
    const stands = (other) => held.some((c) => c.path.includes(other) || c.piece === other.to)
    if (others.some(([other, c]) => !stands(other) && -c.on(other) - (other.from.hold ?? 0) - c.size.front < (c.v * c.v) / 4.4 + 4)) return false
    for (const [, c] of others) c.giveBack()
    return true
  }

  #isStopped = (lane, car) => {
    const gate = signalOf(lane)
    return Boolean(gate && gate.s > car.on(lane) + car.size.front - 1 && this.signals.stops(gate))
  }

  /** Buses go first. A bus that waits for this car does not count. */
  #isFreeOfBuses(car, way, distance) {
    const [[x0, z0], n] = [[way.line.x[0], way.line.z[0]], way.line.x.length]
    const clear = (distance + way.line.length + car.back) / Math.max(car.v, 4.5) + 1.5
    for (const { bus, now, ways, waitsForLight } of this.big) {
      if (Math.hypot(bus.place.x - x0, bus.place.z - z0) > 90 || bus.by === car) continue
      if (car.type === 'lorry' && bus.v > 0.3 && isBeside(car.place, bus.place)) return false
      const reach = (car.size.width + bus.size.width) / 2 + SIDE
      const hits = ([a, b]) => {
        for (let i = 1; i < n; i += 2) if (distanceToSegment(way.line.x[i], way.line.z[i], a, b) < reach) return true
        return false
      }
      const same = bus.place.dx * way.dir[0] + bus.place.dz * way.dir[1] > 0.8 && (bus.place.x - x0) * way.dir[0] + (bus.place.z - z0) * way.dir[1] > 0
      if (hits(now) && !(same && bus.v > 2)) {
        car.heldBy = bus
        return false
      }
      // A bus that waits for a car in the queue behind this one can not start before this one leaves.
      const waitsForQueue = bus.blocked > FACE_TO_FACE && bus.by?.piece === car.piece && bus.by.on(car.piece) < car.on(car.piece)
      if (!same && !waitsForLight && !waitsForQueue && ways.some(({ d, body }) => d / Math.max(bus.v, 3) < clear && hits(body))) return false
    }
    return true
  }

  /** People, buses, guests, and cars of other streets that are in the way. */
  #avoid(car, reach) {
    const { place, size } = car
    car.by = null
    car.avoids.length = 0
    if (car.blocked > PATIENCE) car.insists = car.driven + 9
    const insists = car.driven < (car.insists ?? 0)
    const half = size.width / 2 + (car.type === 'lorry' ? 0.2 : 0)
    const points = []
    const at = (i) => (points[i] ??= car.pointAt(i * PROBE))
    /** Metres until the car comes nearer to a line than `room`. */
    const free = ([a, b], room) => {
      const now = distanceToSegment(...at(0), a, b)
      for (let i = 0; i * PROBE < reach; i++) {
        const d = distanceToSegment(...at(i), a, b)
        if (d < room && (d < now - 0.02 * i || d < 0.2)) return Math.max(0, i * PROBE - PROBE / 2)
      }
      return Infinity
    }
    const isAhead = (x, z, r) => (x - place.x) * place.dx + (z - place.z) * place.dz > -r && Math.abs(x - place.x) < reach + 8 && Math.abs(z - place.z) < reach + 8
    for (const o of this.obstacles) {
      if (!isAhead(o.x, o.z, 0) || (o.yields && insists)) continue
      const gap = free([[o.x, o.z], [o.x, o.z]], half + o.r + SIDE)
      if (gap < Infinity) car.follow(gap, 0)
    }
    let lets = false
    const nose = car.pointAt(size.front)
    for (const { a, b, asks } of this.claims) {
      if (Math.abs(a[0] - place.x) > reach + 25 || Math.abs(a[1] - place.z) > reach + 25 || (asks && insists)) continue
      const gap = free([a, b], half + SIDE)
      // Who has begun to brake for people goes on with it. A car that already stands on the crossing leaves it.
      if (gap === Infinity || distanceToSegment(...nose, a, b) < ON_CROSSING || (!car.lets && gap < (car.v * car.v) / (2 * POLITE))) continue
      lets = true
      car.follow(gap, 0)
    }
    car.lets = lets
    for (const { bus, now, ways, onDeck } of this.big) {
      if (car.squeezes || !isAhead(bus.place.x, bus.place.z, 8) || (onDeck !== car.onDeck && crosses(car, bus))) continue
      const room = half + bus.size.width / 2 + SIDE
      const along = bus.place.dx * place.dx + bus.place.dz * place.dz
      const same = along > 0.5
      // The back of a bus that turns swings out.
      const swing = same && along < 0.97 && !bus.standing ? SWING : 0
      // A bus that drives around something comes back to this lane.
      const gap = free(now, room + (same ? (bus.detour ? 2.4 : 0.4) : bus.v < 0.3 ? cornerOf(bus.size, along) : 0))
      if (gap < Infinity) {
        // Behind a bus at its stop there must be room for a drive around it.
        car.follow(bus.standing && same && !car.aside ? Math.max(gap < 1 ? 0 : 1, gap - ROOM_TO_TURN) : Math.max(0, gap - swing), same ? bus.v : 0)
        if (gap < 10) car.by = bus
      }
      // In a narrow bend the car stops before the place that the bus needs. A bus that already waits is passed.
      if (bus.by === car || (!same && car.piece.granted)) continue
      // A bus beside the car can change to its lane, and the one in front goes first.
      const nose = (now[0][0] - place.x) * place.dx + (now[0][1] - place.z) * place.dz
      if (same && (gap < Infinity || nose < size.wheelbase / 2)) continue
      for (const { body, d } of ways) {
        if (same && d > 24) break
        const until = free(body, room - 0.1)
        if (until > (same ? 0 : 2) && until < Infinity) car.follow(until, same ? bus.v : 0)
      }
    }
    for (const guest of this.guests) {
      if (!isAhead(guest.place.x, guest.place.z, 8)) continue
      const gap = free(bodyOf(guest), half + guest.size.width / 2 + SIDE)
      if (gap < Infinity) car.follow(gap, guest.place.dx * place.dx + guest.place.dz * place.dz > 0.5 ? guest.v : 0)
    }
    for (const other of this.cars) {
      const far = other.aside?.oncoming ? reach : 16
      if (other === car || Math.abs(other.place.x - place.x) > far || Math.abs(other.place.z - place.z) > far || !isAhead(other.place.x, other.place.z, 0)) continue
      if (car.path.includes(other.piece) || other.path.includes(car.piece)) continue
      if (car.onDeck !== other.onDeck && crosses(car, other)) continue
      const { street } = car.piece
      if (street && street === other.piece.street && !other.aside && !car.aside) continue
      if (other.id > car.id && other.avoids.includes(car)) continue
      const body = bodyOf(other)
      const room = half + other.size.width / 2 + 0.1
      let gap = free(body, room)
      // Who drives around a bus needs the way back to its own lane. While it waits beside the bus, others pass it when they have room.
      if (other.aside?.oncoming && place.dx * other.place.dx + place.dz * other.place.dz < 0 && (gap < Infinity || !other.blocked)) {
        const [turns, ends] = [CHANGE, 0].map((left) => other.pointAt(Math.max(0, other.aside.to - other.driven - left)))
        gap = Math.min(gap, free([body[0], turns], room), free([turns, ends], room + ASIDE / 2))
      }
      if (gap > 12 && !other.aside) continue
      car.avoids.push(other)
      car.follow(gap, other.place.dx * place.dx + other.place.dz * place.dz > 0.5 ? other.v : 0)
    }
  }

  /** A bus and a car that block each other: side by side they pass with little room, and otherwise the car drives back. */
  #makeWay(car) {
    const { place } = car
    car.squeezes = car.driven < (car.free ?? 0)
    car.backs = false
    const waits = this.time < car.waitsUntil
    if (waits) car.halt(0)
    const bus = waits ? car.waitsFor : car.by
    if (!bus || bus.by !== car || bus.standing || (!waits && (car.blocked < FACE_TO_FACE || bus.blocked < 2))) return
    const [ahead, aside] = seenFrom(place, bus.place)
    if (!waits && ahead > 0 && Math.abs(aside) > 1.4 && Math.abs(bus.place.dx * place.dx + bus.place.dz * place.dz) > 0.85) {
      car.free = car.driven + 14
      return
    }
    if (!waits) Object.assign(car, { waitsUntil: this.time + WAIT, waitsFor: bus })
    const isBehind = (c) => {
      const [far, side] = seenFrom(place, c.place)
      return far < 0 && Math.abs(side) < 2 && -far < (c.length + car.length) / 2 + 1
    }
    const isFree = (car.k > 0 || car.s > 2) && !this.#near(place.x, place.z, 12).some((c) => c !== car && isBehind(c))
    if (isFree) car.backs = true
    else if (car.blocked > FACE_TO_FACE * 3) car.free = car.driven + 14
  }

  /** Drives around a bus at its stop when the lane beside it is free. */
  #passBus(car) {
    const { by: bus, place, path } = car
    const [head] = bodyOf(bus)
    const nose = seenFrom(place, { x: head[0], z: head[1] })[0]
    const way = nose + bus.size.width / 2 + car.back + CHANGE + 2
    let oncoming = false
    const beside = []
    for (let i = car.k, d = -car.s; d < way; d += path[i++].line.length) {
      const piece = path[i]
      if (!piece) return
      const { street } = piece
      if (!street && Math.abs(piece.angle) > 0.3) return
      if (street && piece.index === piece.last) {
        if (street.width < 5.4 || !street.there || !street.back) return
        oncoming = true
      } else if (street) {
        beside.push(this.streets.lanes(piece.id)[piece.index + 1])
        if (this.#joins(car, beside)) return
      }
      if (piece.gates.some((g) => d + g.s > 0 && d + g.s < way + 8 && this.signals.stops(g))) return
    }
    // Along the street and not in a straight line, because cars came from behind a bend.
    const trail = Array.from({ length: Math.ceil((way + 105) / TRAIL) }, (_, i) => car.pointAt(i * TRAIL - 28))
    const isInWay = (v) => {
      const { ahead: far, aside, along } = onTrail(trail, v)
      const ahead = far - 28
      if (far === undefined || ahead > way + 75) return false
      if (along < -0.4) return oncoming && (v.v > 0.3 || aside > -4.6) && ahead > -8
      if (along < 0.4) return ahead > 0 && ahead < way + 12 && v.v > 0.3
      // In the same direction: cars on the lane beside, and a queue behind the bus.
      if (aside < -1.6) return ahead < way + 8 && ahead > -8 - v.v * 7
      return aside < 1.6 && ahead > nose && ahead < way + car.length + 4 && v.v < 4
    }
    if ([...this.buses, ...this.guests, ...this.cars].some((v) => v !== bus && v !== car && isInWay(v))) return
    if (this.cars.some((c) => c !== car && c.aside && Math.hypot(c.place.x - place.x, c.place.z - place.z) < 60)) return
    car.aside = { from: car.driven, to: car.driven + way, since: this.time, oncoming, beside, trip: bus.trip }
  }

  /** Goes back to the lane at once when the bus has left. Cars that drove on beside an empty lane met others there. */
  #comeBack({ aside, place, driven, size }) {
    const bus = this.buses.find((b) => b.trip === aside.trip)
    if (!bus || bus.standing) return
    const [, tail] = bodyOf(bus)
    if (seenFrom(place, { x: tail[0], z: tail[1] })[0] < CHANGE + size.wheelbase + size.front) return
    // The same place beside the lane as now, on the way back.
    aside.to = Math.min(aside.to, driven + Math.min(CHANGE, driven - aside.from))
  }

  /** Whether somebody comes around a corner to one of the lanes beside a bus. */
  #joins(car, lanes) {
    return lanes.some((lane) => this.cars.some((c) => c !== car && c.v > 0.3 && c.path.includes(lane) && c.on(lane) < 0 && c.on(lane) > -8 - c.v * 5))
  }

  /** Whether somebody comes towards a car that stands beside a bus, on the lane that the car still needs. */
  #meets(car) {
    const { aside } = car
    const way = aside.to - car.driven
    // The lane of the car, without the way around the bus.
    car.aside = null
    const trail = Array.from({ length: Math.ceil((way + 75) / TRAIL) }, (_, i) => car.pointAt(i * TRAIL))
    car.aside = aside
    return [...this.buses, ...this.guests, ...this.cars].some((v) => {
      if (v === car || v.v < 0.3) return false
      const near = onTrail(trail, v)
      return near.ahead > 0 && near.along < -0.4 && near.aside > -4.8
    })
  }
}

/** The place of a vehicle beside a list of points: metres `ahead` of the first one, and `aside` to the right. Farther than 9 m away it has none. */
function onTrail(trail, { place }) {
  let near = { away: 9 }
  for (let i = 1; i < trail.length; i++) {
    const [[x, z], [toX, toZ]] = [trail[i - 1], trail[i]]
    const size = Math.hypot(toX - x, toZ - z) || 1
    const [dx, dz] = [(toX - x) / size, (toZ - z) / size]
    const [far, aside] = seenFrom({ x, z, dx, dz }, place)
    const away = Math.abs(aside) + Math.max(0, -far, far - size)
    if (away < near.away) near = { away, aside, ahead: (i - 1) * TRAIL + far, along: dx * place.dx + dz * place.dz }
  }
  return near
}

/** Whether the last car on a lane leaves no room for another one. */
function isFull(lane, car) {
  const last = lane.cars.reduce((a, b) => (a && a.on(lane) < b.on(lane) ? a : b), null)
  return Boolean(last && last.v < 3 && last.on(lane) - last.back < car.length + 1.5)
}
/** Metres ahead of a vehicle and to its right. */
const seenFrom = ({ x, z, dx, dz }, p) => [(p.x - x) * dx + (p.z - z) * dz, (p.z - z) * dx - (p.x - x) * dz]
/** How far the corner of a long vehicle reaches beyond the round end that the calculation uses, for one at an angle with this cosine. */
const cornerOf = ({ width }, cosine) => (width / 2) * (Math.abs(cosine) + Math.sqrt(Math.max(0, 1 - cosine * cosine)) - 1)
/** Whether a bus drives on the next lane. The back of a lorry swings out to it in a junction. */
function isBeside(place, bus) {
  const [ahead, aside] = seenFrom(place, bus)
  return Math.abs(aside) > 2 && Math.abs(aside) < 4.5 && ahead > -14 && ahead < 8 && place.dx * bus.dx + place.dz * bus.dz > 0.9
}
/** Streets on two levels cross. On one street the one vehicle can be on the bridge while the other one is just before it. */
const crosses = ({ place: a }, { place: b }) => Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.7
const pick = ({ track, s, size, place, detour, standing, trip }) => ({ track, s, size, place, detour, standing, trip })
const at = [0, 0]
