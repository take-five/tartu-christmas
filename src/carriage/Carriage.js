import { outlines } from './outline.js'
import { standOn } from './pose.js'
import { CORNERS, STAND } from './route.js'
import { SIZE } from './size.js'
import { Track } from './Track.js'
import { Ahead } from './ahead.js'
import { askPeople, keepOff } from './courtesy.js'

/** The speed of a walk on a straight way and in the narrowest bends, in m/s. The bends count from this radius, in metres. */
const [WALK, TURN, WIDE] = [1.8, 1.25, 16]
/** How the horse starts and stops, and how hard it can stop for somebody who steps on the way, in m/s². */
const [STARTS, STOPS, HARD] = [0.45, 0.55, 2]
/** The horse stops this far before something, in metres. */
const ROOM = 0.8
/** Seconds that the carriage waits for passengers, and between the moment when they sit and the start. */
const [WAITS, READY] = [150, 3]
/** The driver does not wait longer than this for people who only ask to cross, in seconds. */
const POLITE = 6
/** The place of a walking person after this time counts too, in seconds. */
const SOON = 1
const BODY = 0.24

/**
 * The horse, the carriage and its driver on their way. It has no drawing, so tests can drive it. `mode` is 'waits' at the stand,
 * 'drives', or 'holds' when somebody wants to get off on the way.
 */
export class Carriage {
  mode = 'waits'
  v = 0
  /** Metres since the beginning, for the wheels and the feet. */
  driven = 0
  /** Seconds until the next round, and seconds that the carriage has stood because something is in its way. */
  wait = WAITS
  blocked = 0
  poses = null

  /** `isOpen(x, z, person)` tells whether a person can step to a place. */
  constructor(terrain, { isOpen } = {}) {
    Object.assign(this, { terrain, isOpen, track: new Track(CORNERS) })
    this.home = this.track.nearest(...STAND)
    this.s = this.home
    this.#place(0)
  }

  /** The body of the carriage as the camera and the seats need it. */
  get place() {
    return this.at.coach
  }

  get pose() {
    return this.poses.body
  }

  get isAtStand() {
    return this.mode === 'waits' && this.v === 0
  }

  /** Metres of this round that are left. */
  get left() {
    return this.home + this.track.length - this.s
  }

  /** Starts a round. */
  start(after = READY) {
    if (this.mode === 'waits') this.wait = Math.min(this.wait, after)
    else this.mode = 'drives'
  }

  /** Stops on the way, until start(). */
  hold() {
    if (this.mode === 'drives') this.mode = 'holds'
  }

  /** Back at the stand at once, when nobody is near. */
  reset() {
    Object.assign(this, { mode: 'waits', s: this.home, v: 0, wait: WAITS, blocked: 0, poses: null })
    this.#place(0)
  }

  /** `people` are { x, z, heading, speed }, `vehicles` other vehicles, and `claims` parts of crossings that people use. `mayLeave` keeps the carriage at the stand when it is false. */
  update(dt, { people = [], player = null, vehicles = [], claims = [], mayLeave = true } = {}) {
    if (this.mode === 'waits') {
      this.wait -= dt
      if (this.wait <= 0 && mayLeave) this.mode = 'drives'
      else this.wait = Math.max(0, this.wait)
    }
    const goal = this.mode === 'drives' ? this.#free(dt, people, player, vehicles, claims) : 0
    const change = goal - this.v
    this.v += Math.max(-(this.mode === 'drives' ? HARD : STOPS) * dt, Math.min(STARTS * dt, change))
    if (this.v < 0.02 && goal === 0) this.v = 0
    const way = this.v * dt
    this.s += way
    this.driven += way
    if (this.mode === 'drives' && this.left < 0.05) Object.assign(this, { mode: 'waits', s: this.home, v: 0, wait: WAITS })
    this.#place(dt)
    keepOff(people.filter((p) => Math.hypot(p.x - this.at.horse.x, p.z - this.at.horse.z) < 9), this.bodies, dt, this.isOpen)
    return way
  }

  /** The speed that the way ahead allows. */
  #free(dt, people, player, vehicles, claims) {
    const { track, s, at } = this
    const ahead = new Ahead(track, s)
    let limit = WALK
    for (const d of [0, 1.5, 3, SIZE.shafts + 1.5]) limit = Math.min(limit, TURN + (WALK - TURN) * Math.min(1, track.radius(s + d) / WIDE))
    // Close to the stand it comes to a stop at the right place.
    limit = Math.min(limit, Math.sqrt(2 * STOPS * Math.max(0, this.left)) + 0.05)
    let gap = Infinity
    let isPerson = false
    const meet = (d, v = 0, room = ROOM) => {
      gap = Math.min(gap, d)
      limit = Math.min(limit, Math.sqrt(v * v + 2 * STOPS * Math.max(0, d - room)))
    }
    const persons = player ? [...people, player] : people
    const near = persons.filter((p) => Math.hypot(p.x - at.horse.x, p.z - at.horse.z) < 14)
    for (const p of near) {
      const d = ahead.toPoint(p.x, p.z, BODY)
      const [x, z] = [p.x + Math.sin(p.heading ?? 0) * (p.speed ?? 0) * SOON, p.z + Math.cos(p.heading ?? 0) * (p.speed ?? 0) * SOON]
      const later = p.speed ? ahead.toPoint(x, z, 0) : Infinity
      const least = Math.min(d, later < 1 ? Infinity : later)
      if (least < Infinity) meet(least)
      isPerson ||= least < 3
    }
    for (const car of vehicles) {
      const { gap: d, v } = ahead.toVehicle(car, at.horse)
      if (d > -SIZE.nose && d < Infinity) meet(d, v, 1.6)
    }
    for (const { a, b, asks } of claims) {
      if (asks && this.blocked > POLITE) continue
      const d = ahead.toLine(a, b, BODY)
      // On the crossing it goes on, and it does not brake hard for people who only wait.
      if (d < 0 || (asks && d < (this.v * this.v) / (2 * STOPS))) continue
      if (d < Infinity) meet(d)
    }
    askPeople(near.filter((p) => p !== player), { track, s, waited: isPerson ? this.blocked : 0 }, dt, this.isOpen)
    if (gap < ROOM + 0.05) limit = 0
    this.blocked = this.v < 0.1 && gap < 3 ? this.blocked + dt : Math.max(0, this.blocked - dt * 2)
    return limit
  }

  #place(dt) {
    this.at = this.track.at(this.s)
    this.poses = standOn(this.terrain, this.at, this.poses, dt)
  }

  /** The two bodies for other traffic and for people: { place, size, v, pointAt }. `pointAt(d)` is the place of the front after `d` metres. */
  get bodies() {
    const { at, v, track, s } = this
    return [
      { place: at.horse, v, size: { width: SIZE.horse, wheelbase: 0, front: SIZE.nose, rear: SIZE.shafts }, pointAt: (d) => track.pointAt(s + d) },
      { place: at.coach, v, size: { width: SIZE.width, wheelbase: SIZE.wheelbase, front: SIZE.front, rear: SIZE.tail }, pointAt: (d) => track.axleAt(s + d) },
    ]
  }

  get outlines() {
    return outlines(this.at)
  }
}
