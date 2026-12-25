import { placeAt } from './place.js'
import { BUS, DOOR_AHEAD } from './size.js'
import { BRAKE, SPEED_UP, valueAt } from './Track.js'

/** Seconds that the doors need to open, and that they stay open at least. */
const [DOORS, DWELL] = [1.4, 9]
const LAST_DWELL = 20
/** Seconds between a player who gets on and the closing of the doors, at least. */
const BOARDING = 10
/** The slowest and the fastest pace, as a share of the speed that the road allows. */
const SLOWEST = 0.62
/** Seconds that a stop costs in addition to the way at full speed. */
const STOP_COST = 6
const CREEP = 0.35
/** Seconds until one of two buses gives way backwards, and its speed, in m/s. */
const [FACE_TO_FACE, BACK_UP] = [5, 0.9]
/** Speed beside a bus that stands, in m/s. */
const BESIDE = 5
/** Braking for somebody who steps on the road, in m/s². */
const EMERGENCY = 6
/** The hardest braking for a light that has just changed, in m/s². */
const HARD = 2
/** A bus behind another one that stands at the same stop opens its doors this many metres before the sign. */
const SECOND_PLACE = 46

/** One bus on one trip. `s` is the place of its front axle on the track. */
export class Bus {
  size = BUS
  v = 0
  doors = 0
  /** Free metres ahead, from the queue. */
  room = Infinity
  blocked = 0
  standing = false
  done = false
  detour = null
  canBackUp = () => false
  /** People are in a door, so it stays open. */
  busy = false
  /** The player sits in this bus. It does not wait for the timetable, because minutes at a stop are dull. */
  mine = false
  /** The bus of the player or a car stands behind this one. */
  urged = false
  /** Metres driven, for the wheels. */
  driven = 0

  constructor({ trip, shift, key }, track, id) {
    Object.assign(this, { trip, shift, key, track, id })
    this.next = 0
    this.moveTo(this.target(0))
  }

  /** Where the front axle stands when the front door is at the sign. */
  target(i) {
    return this.track.stops[i] - DOOR_AHEAD
  }

  timeAt(i) {
    return this.trip.times[i] + this.shift
  }

  leavesAt(i) {
    return this.trip.leaves[i] + this.shift
  }

  get last() {
    return this.trip.times.length - 1
  }

  get open() {
    return this.standing && this.doors > 0.8
  }

  moveTo(s) {
    this.s = s
    this.place = placeAt(this.track, s, this.detour)
  }

  /** Puts the bus where the timetable has it at a clock. */
  start(clock) {
    let i = 0
    while (i < this.last && this.timeAt(i + 1) <= clock) i++
    if (clock < this.leavesAt(i) || i === this.last) {
      this.next = i
      this.moveTo(this.target(i))
      this.stand()
      this.doors = 1
      return
    }
    const share = (clock - this.leavesAt(i)) / Math.max(1, this.timeAt(i + 1) - this.leavesAt(i))
    const [from, to] = [this.target(i), this.target(i + 1)]
    this.next = i + 1
    this.moveTo(from + (to - from) * share)
    this.v = Math.min(valueAt(this.track.speed, this.s) * 0.7, Math.sqrt(2 * BRAKE * 0.8 * (to - this.s)))
  }

  stand() {
    this.standing = true
    this.v = 0
    this.wait = this.next === this.last ? LAST_DWELL : DWELL
  }

  /** The player gets on. */
  board() {
    this.mine = true
    this.wait = Math.max(this.wait, BOARDING)
  }

  /** Seconds that the bus still stands at its stop, when nobody is in the doors. */
  waitsFor(clock) {
    const early = this.mine || this.urged || this.next === this.last ? 0 : this.leavesAt(this.next) - clock
    return Math.max(0, this.wait, early)
  }

  /** Expected time at a stop that is still ahead. */
  arrival(i, clock) {
    const { time } = this.track
    const way = valueAt(time, this.target(i)) - valueAt(time, this.s) + (i - this.next) * (STOP_COST + DWELL) + (this.standing ? this.waitsFor(clock) : 0)
    return this.mine ? clock + way : Math.max(this.timeAt(i), clock + way)
  }

  /** `held` keeps the doors open, for a player who is about to get on. */
  step(dt, clock, held = false) {
    if (this.standing) this.#atStop(dt, clock, held)
    else this.#drive(dt, clock)
  }

  #atStop(dt, clock, held) {
    this.wait -= dt
    const leaves = this.waitsFor(clock) <= 0 && !held && !this.busy
    this.doors = Math.max(0, Math.min(1, this.doors + (leaves ? -dt : dt) / DOORS))
    if (!leaves || this.doors > 0) return
    if (this.next === this.last) {
      this.done = true
      return
    }
    this.standing = false
    this.leftAt = this.s
    this.next++
  }

  get stops() {
    return this.standing || !this.goesOn
  }

  get goesOn() {
    return this.target(this.next) - this.s > SECOND_PLACE + 10
  }

  /** Drives around `by`, which waits at a stop, when `queue` finds the lane beside it free. */
  pass(queue) {
    if (this.detour && this.s - BUS.wheelbase > this.detour.to) this.detour = null
    if (this.detour || !this.by?.standing || this.room > 6) return
    this.detour = queue.around(this, this.by, this.target(this.next))
  }

  /** Stops at the next red light. `gateRoom` is 0 while the bus waits there, and `gate` is the light. */
  obey(signals, clock) {
    this.gateRoom = Infinity
    const front = this.s + BUS.front
    const gate = this.track.gates?.find((g) => g.s > front - 1)
    if (!gate || gate.s - front > 90 || !signals.stops(gate, clock)) return
    const gap = Math.max(0, gate.s - front - 0.3)
    // A bus that can not stop any more drives on.
    if (gap < (this.v * this.v) / (2 * HARD) - 0.5 && signals.light(gate, clock) !== 'red') return
    this.gateRoom = gap < 1.5 ? 0 : gap
    this.gate = gate
    if (gap >= this.room) return
    this.room = gap
    this.by = null
  }

  #drive(dt, clock) {
    const { track, by } = this
    // Two buses that block each other in a narrow bend: the newer one drives back a little.
    if (by?.by === this && !by.standing && this.blocked > FACE_TO_FACE && by.blocked > FACE_TO_FACE && this.id > by.id && this.canBackUp()) {
      return this.moveTo(this.s - BACK_UP * dt)
    }
    const way = this.target(this.next) - this.s
    // With time to spare the bus drives slower, and does not wait long at every stop.
    const free = valueAt(track.time, this.target(this.next)) - valueAt(track.time, this.s) + STOP_COST
    const pace = this.mine ? 1 : Math.max(SLOWEST, Math.min(1, free / Math.max(1, this.timeAt(this.next) - DWELL - clock)))
    const allowed = Math.min(valueAt(track.speed, this.s + this.v * dt) * pace, Math.sqrt(2 * BRAKE * 0.9 * Math.max(0, way)), this.detour ? BESIDE : Infinity)
    const safe = this.room === Infinity ? Infinity : Math.sqrt(2 * BRAKE * 0.9 * Math.max(0, this.room))
    const goal = Math.min(Math.max(allowed, CREEP), safe)
    const brake = safe < allowed && this.v * this.v > 2 * BRAKE * 1.3 * Math.max(0.05, this.room) ? EMERGENCY : BRAKE * 1.5
    this.v = Math.max(0, goal > this.v ? Math.min(goal, this.v + SPEED_UP * dt) : Math.max(goal, this.v - brake * dt))
    const move = Math.min(this.v * dt, Math.max(0, this.room), Math.max(0, way))
    this.driven += move
    if (move > 0) this.moveTo(this.s + move)
    this.blocked = this.v < 0.1 ? this.blocked + dt : 0
    const behind = this.blocked > 1 && way < SECOND_PLACE && by?.standing
    if (way - move < 0.05 || behind) this.stand()
  }
}
