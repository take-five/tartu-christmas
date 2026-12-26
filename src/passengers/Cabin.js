import { beside, insideOf } from '../bus/place.js'
import { axesOf, within } from '../bus/pose.js'
import { BUS, DOORS } from '../bus/size.js'
import { advance, play } from '../people/playback.js'
import { turn } from '../people/turn.js'
import { stepTo } from './moves.js'
import { EDGE, PLACES, nearestDoor, wayIn, wayOut } from './plan.js'

const HALF = BUS.width / 2
/** Seconds to sit down or to get up, and between two people at one door. */
const [SIT, GAP] = [0.7, 1]
/** Share of the usual pace in the aisle. */
const CALM = 0.85
/** How fast people take a step up or down. */
const CLIMB = 9
const FORWARD = Math.PI

/** The clip of somebody on a seat. In `sit_b` women and girls lean forward, about 10 cm away from the backrest. */
export const poseOf = ({ acts, character }) => (character.sex === 'female' && acts.sit === 'sit_b' ? 'sit' : acts.sit)

/** Metres between two people in the aisle. */
const SPACE = 0.5

/** Of two people who leave, the one nearer to the door goes first. Of two who get on, the one who came first. */
const rank = ({ leaves, order, way, body }) => (leaves ? way.length * 100 + (way.length ? Math.hypot(way[0].x - body.x, way[0].z - body.z) : 0) : order)
const smooth = (t) => t * t * (3 - 2 * t)

/**
 * The passengers of one bus. A passenger has `ride` { seat, sits, body, way, leaves, door }: `body` is the place in the axes
 * of the bus, `sits` goes from 0 to 1 when they sit down, and `way` lists the points that are still ahead.
 */
export class Cabin {
  people = new Set()
  /** Those who go to a door now, and seconds since the doors opened. */
  expected = new Set()
  age = 0
  /** Seconds until the next person can go through each door. */
  gates = DOORS.map(() => 0)
  closes = false
  /** Doors from which people can walk away at the stop where the bus stands. */
  exits = new Set()
  #entered = 0
  #doors = 0

  /** `walk(x, z, fromY)` gives the floor outside. */
  constructor(bus, walk) {
    Object.assign(this, { bus, walk })
  }

  /** Seats that are free and can be reached. */
  get free() {
    const taken = this.taken
    return PLACES.filter((s) => !taken.has(s) && !(s.inner && taken.has(s.inner)))
  }

  get taken() {
    return new Set([...this.people].map((p) => p.ride.seat))
  }

  /** Puts a person on a seat at once. */
  seat(person, seat) {
    person.ride = { seat, sits: 1, body: { x: seat.x, z: seat.hips, y: seat.floor, heading: FORWARD }, way: [], leaves: false }
    this.people.add(person)
    play(person.motion, poseOf(person))
    this.#place(person)
  }

  /** Lets a person who stands beside a door go to a seat. */
  enter(person, seat, door) {
    const { place } = this.bus
    const [x, z] = insideOf(place, person.x, person.z)
    person.ride = { seat, sits: 0, door, order: this.#entered++, leaves: false, way: wayIn(seat, door), body: { x, z, y: person.y - this.bus.pose.y, heading: person.heading - this.#heading() } }
    this.people.add(person)
    this.gates[door] = GAP
  }

  /** People who can get up now: nobody sits between them and the aisle. */
  get able() {
    const taken = this.taken
    return [...this.people].filter(({ ride }) => ride.sits === 1 && !ride.leaves && !(ride.seat.inner && taken.has(ride.seat.inner)))
  }

  /** Tells the cabin which doors people can use at this stop. Those who already wait at another door go to the nearest of these. */
  reach(doors) {
    this.exits = new Set(doors)
    if (!doors.length) return
    for (const { ride } of this.people) {
      if (!ride.leaves || this.exits.has(ride.door)) continue
      const [old, door] = [DOORS[ride.door], nearestDoor(DOORS[ride.door], doors)]
      const aisle = ride.way.length > 2 ? ride.way.slice(0, -3) : [{ x: 0, z: old }]
      Object.assign(ride, { door, way: [...aisle, ...wayOut(ride.seat, door).slice(1)] })
    }
  }

  /** Whether somebody is on the way to a door that they can use now. */
  get isEmptying() {
    return [...this.people].some(({ ride }) => ride.leaves && this.exits.has(ride.door))
  }

  /** Whether somebody is between the ground and the aisle. */
  get isBoarding() {
    return [...this.people].some(({ ride }) => !ride.leaves && ride.body.x > EDGE - 0.3)
  }

  /** Sends a passenger to the nearest of some doors. */
  leave({ ride }, doors, wait = 0) {
    const door = nearestDoor(ride.seat.z, doors)
    Object.assign(ride, { leaves: true, door, way: wayOut(ride.seat, door), wait })
  }

  /** Whether a person outside can go in through a door now. */
  isOpen(door) {
    return this.bus.open && !this.closes && this.gates[door] <= 0 && ![...this.people].some(({ ride }) => ride.leaves && ride.door === door)
  }

  /** Moves everybody. Returns { person, leaves } for those who stand outside now. Without `leaves` the doors closed before them. */
  update(dt) {
    const { bus } = this
    this.closes = bus.doors < this.#doors || !bus.standing
    this.#doors = bus.doors
    this.gates = this.gates.map((t) => Math.max(0, t - dt))
    const out = []
    for (const person of this.people) {
      this.#move(person, dt)
      const { leaves, way, body } = person.ride
      const isLate = !leaves && this.closes && body.x > HALF + 0.3
      if (leaves ? way.length : !isLate) continue
      this.people.delete(person)
      person.ride = null
      out.push({ person, leaves })
    }
    return out
  }

  #move(person, dt) {
    const { ride } = person
    const { body, seat, way } = ride
    const from = { x: body.x, z: body.z }
    if (ride.wait > 0) ride.wait -= dt
    else if (ride.leaves && ride.sits > 0) this.#sit(ride, Math.max(0, ride.sits - dt / SIT))
    else if (way.length) {
      // The last point is outside. Nobody goes there while the doors move, or while somebody else is in the door.
      const isAtStep = ride.leaves && way.length === 1 && !ride.goes
      if (isAtStep && this.bus.open && !this.closes && this.exits.has(ride.door) && this.gates[ride.door] <= 0) {
        ride.goes = true
        this.gates[ride.door] = GAP
      }
      if ((!isAtStep || ride.goes) && !this.#isBehind(ride) && stepTo(body, way[0], this.#pace(person), dt)) way.shift()
    } else if (!ride.leaves && ride.sits < 1) {
      const error = turn(body, FORWARD, dt * 1.5)
      if (Math.abs(error) < 0.4) this.#sit(ride, Math.min(1, ride.sits + dt / SIT))
    }
    const moved = ride.sits > 0 ? 0 : Math.hypot(body.x - from.x, body.z - from.z)
    if (ride.sits === 0) {
      // Beside its row the floor of a seat is higher than the aisle.
      const floor = body.x > EDGE + 0.15 ? null : Math.abs(body.x) > 0.25 && Math.abs(body.z - seat.front) < 0.3 ? seat.floor : BUS.floor
      const goal = floor ?? this.#ground(body)
      body.y += (goal - body.y) * Math.min(1, CLIMB * dt)
    }
    const sits = ride.leaves ? ride.sits > 0.6 : ride.sits > 0
    play(person.motion, sits ? poseOf(person) : person.acts[moved > 0.1 * dt ? 'walk' : 'idle'])
    advance(person.motion, person.character.clips, dt, moved / person.scale)
    this.#place(person)
  }

  /** People who go the same way do not walk into the one before them. */
  #isBehind(ride) {
    const [goal] = ride.way
    const { body } = ride
    for (const { ride: other } of this.people) {
      if (other === ride || other.sits > 0 || other.leaves !== ride.leaves || rank(other) >= rank(ride)) continue
      const [dx, dz] = [other.body.x - body.x, other.body.z - body.z]
      if (Math.hypot(dx, dz) < SPACE && dx * (goal.x - body.x) + dz * (goal.z - body.z) > 0) return true
    }
    return false
  }

  #sit(ride, share) {
    ride.sits = share
    ride.body.x = ride.seat.x
    ride.body.z = ride.seat.front + (ride.seat.hips - ride.seat.front) * smooth(share)
  }

  #pace({ character, acts, scale }) {
    return (character.clips[acts.walk].speed || 1.2) * scale * CALM
  }

  #ground({ x, z }) {
    const { place, pose } = this.bus
    const [wx, wz] = beside(place, x, z)
    return this.walk(wx, wz, pose.y + 0.4) - pose.y
  }

  #heading() {
    const { dx, dz } = this.bus.place
    return Math.atan2(-dx, -dz)
  }

  #place(person) {
    const { bus } = this
    const { body, sits, seat } = person.ride
    // The hips of a person who sits are on the cushion, so the legs of short people do not reach the floor.
    const seated = seat.cushion - (person.character.clips[poseOf(person)].seat_height ?? 0.5) * person.scale
    const y = sits ? seat.floor + (seated - seat.floor) * smooth(sits) : body.y
    if (sits) body.y = seat.floor
    ;[person.x, person.y, person.z] = within(axesOf(bus.place, bus.pose), { x: body.x, y, z: body.z })
    person.floor = person.y
    person.heading = body.heading + this.#heading()
    person.inside = body.x < HALF
  }
}
