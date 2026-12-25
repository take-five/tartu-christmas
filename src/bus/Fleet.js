import { due } from '../render/rare.js'
import { Bus } from './Bus.js'
import { Queue } from './Queue.js'
import { BUS } from './size.js'

/** Seconds of one step of the simulation at most. */
const STEP = 0.1
/** A new bus needs this much free road, from middle to middle. */
const ROOM = 16
/** A bus appears and disappears where the player does not see it. It waits for that this long, in seconds. */
const PATIENCE = 120
/** A vehicle waits behind a bus when it has not moved for this many seconds. */
const QUEUED = 2

/** All buses that are on the way in the city. */
export class Fleet {
  buses = []
  gone = new Set()
  waiting = new Map()

  /** `unseen(x, z)` tells whether the player would not notice a bus that appears there. The tracks have the gates of the `signals`. Buses without a pose are far away, and they move once in `rare` seconds. */
  constructor(timetable, trackOf, { unseen = () => true, signals = null, rare = 0 } = {}) {
    Object.assign(this, { timetable, trackOf, unseen, signals, rare })
    this.queue = new Queue()
    this.id = 0
  }

  /** Places all buses as the timetable has them at a clock. */
  start(clock) {
    this.clock = clock
    this.buses = []
    this.gone.clear()
    this.waiting.clear()
    this.queue.sort([])
    for (const run of this.timetable.running(clock)) {
      const bus = this.#create(run)
      bus.start(clock)
      // The timetable has seconds of its own, and two buses can have the same place in it.
      for (let k = 0; k < 40 && !this.#isFree(bus) && bus.s > 20; k++) {
        bus.standing = false
        bus.v = 0
        if (bus.next && bus.s - 5 < bus.target(bus.next - 1)) bus.next--
        bus.moveTo(bus.s - 5)
      }
      if (this.#isFree(bus)) this.#add(bus)
      // A bus that has not left its first stop appears when the stop is free.
      else if (bus.next > 0) this.gone.add(run.key)
    }
  }

  #create(run) {
    const bus = new Bus(run, this.trackOf(run.trip.pattern), this.id++)
    bus.canBackUp = () => this.queue.isFreeBehind(bus)
    return bus
  }

  #add(bus) {
    this.buses.push(bus)
    this.queue.sort(this.buses)
  }

  #isFree({ place }) {
    return !this.queue.near(place.x, place.z, ROOM).some((other) => apart(place, other.place) < ROOM)
  }

  /** `keep` is the bus of the player, and `held` a bus that waits for the player. `guests` are cars. */
  step(dt, { keep = null, held = null, obstacles = [], guests = [] } = {}) {
    Object.assign(this.queue, { obstacles, guests })
    for (let left = dt; left > 1e-6; left -= STEP) this.#tick(Math.min(STEP, left), keep, held)
  }

  #tick(dt, keep, held) {
    this.clock += dt
    this.#mark(keep)
    if (Math.floor(this.clock) !== Math.floor(this.clock - dt)) this.#renew(keep)
    // First everybody looks, then everybody moves. The order in the list has no effect.
    const moving = this.buses.map((bus) => [bus, due(bus, dt, bus.pose || bus === keep || bus === held ? 0 : this.rare)]).filter(([, time]) => time !== null)
    for (const [bus] of moving) if (!bus.standing) {
      Object.assign(bus, this.queue.ahead(bus))
      bus.pass(this.queue)
      if (this.signals) bus.obey(this.signals, this.clock)
    }
    for (const [bus, time] of moving) if (!bus.done) bus.step(time, this.clock, bus === held || (bus.standing && bus.doors > 0 && this.queue.isPassed(bus)))
    this.queue.sort(this.buses)
  }

  /**
   * The bus of the player does not wait for the timetable, and neither do the buses that this bus or a car stands behind.
   * A car behind it can also wait before the junction (`heldBy`).
   * The timetable has up to 6 minutes to spare before the stops of the centre, and a bus that waits there stands on a lane of the street.
   */
  #mark(keep) {
    for (const bus of this.buses) Object.assign(bus, { mine: bus === keep, urged: false })
    for (const { by, heldBy, blocked } of keep ? [keep, ...this.queue.guests] : this.queue.guests) {
      if (blocked > QUEUED) for (let ahead = by ?? heldBy; ahead?.trip && !ahead.urged && ahead !== keep; ahead = ahead.by) ahead.urged = true
    }
  }

  /** Once a second: new trips begin, and finished buses leave. */
  #renew(keep) {
    const running = this.timetable.running(this.clock)
    const keys = new Set(running.map((r) => r.key))
    for (const key of this.gone) if (!keys.has(key)) this.gone.delete(key)
    const has = new Set(this.buses.map((b) => b.key))
    const inTheWay = new Set(this.buses.map((b) => b.by))
    this.buses = this.buses.filter((bus) => {
      if (!bus.done || bus === keep) return true
      bus.idle = (bus.idle ?? 0) + 1
      const leaves = this.unseen(bus.place.x, bus.place.z) || inTheWay.has(bus) || bus.idle > PATIENCE
      if (leaves) this.gone.add(bus.key)
      return !leaves
    })
    this.queue.sort(this.buses)
    for (const run of running) {
      if (has.has(run.key) || this.gone.has(run.key)) continue
      const bus = this.#create(run)
      const late = this.clock > bus.timeAt(0) - 15
      if (!this.#isFree(bus) || !(late || this.unseen(bus.place.x, bus.place.z))) continue
      bus.stand()
      this.#add(bus)
    }
  }

  /** The next buses at a stop: { line, to, time, bus }. `time` is the expected clock. */
  departures(id, count = 4, ahead = 3600) {
    return this.timetable.callsAt(id, this.clock - 900, ahead + 900).flatMap(({ trip, i, key, time }) => {
      const bus = this.buses.find((b) => b.key === key)
      if (!bus) return time >= this.clock && !this.gone.has(key) ? [{ line: trip.line, to: trip.to, time, key, i }] : []
      if (i < bus.next) return []
      return [{ line: trip.line, to: trip.to, time: bus.standing && i === bus.next ? this.clock : bus.arrival(i, this.clock), key, i, bus }]
    }).sort((a, b) => a.time - b.time).slice(0, count)
  }
}

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const LENGTH = BUS.front + BUS.wheelbase + BUS.rear
