import { beside, insideOf } from '../bus/place.js'
import { BUS, DOORS } from '../bus/size.js'
import { DETAIL } from '../bus/BusRenderer.js'
import { createMotion } from '../people/playback.js'
import { rng } from '../random.js'
import { Cabin } from './Cabin.js'
import { Platform } from './Platform.js'
import { BESIDE, nearestDoor, quietest } from './plan.js'

/** Stops within the first distance get people, and those beyond the second lose them, in metres. */
const [NEAR, GONE] = [160, 176]
/** Nobody appears in sight nearer than this, and nobody appears beside the player. */
const [VISIBLE, CLOSE] = [152, 20]
/** Passengers exist before the player can see into the bus. */
const [BOARD, LEFT] = [75, 95]
/** The first place of a stop must be this near to the front door, in metres. */
const TO_DOOR = 19
/** People who get on and off at one stop. */
const [ON, OFF] = [4, 3]
/** People stand this far beside a door while others get off, and behind each other. */
const [ASIDE, QUEUE] = [0.95, 0.65]
/** Seconds between two people who get up. */
const DELAY = 0.8
/** The doors stay open for people on the way to them, but not longer than this many seconds. */
const PATIENCE = 18

/** People who wait at the bus stops, and passengers of the buses around the player. */
export class Passengers {
  platforms = new Map()
  cabins = new Map()
  people = []
  #look = 0
  /** True after a jump, until all stops have their people. */
  #isNew = false

  /** `stops()` lists the platforms around the player, and `pool` has the people on the paths. */
  constructor({ cast, pool, stops, walk, random = rng(6177) }) {
    Object.assign(this, { cast, pool, stops, walk, random })
  }

  /** People in the open. The others are inside a bus. */
  get outside() {
    return this.people.filter((p) => !p.inside)
  }

  /** People who can be drawn: a bus far away has no glass, so nobody is seen in it. */
  get visible() {
    return this.people.filter((p) => !p.hidden)
  }

  /** Call after the buses moved. `mine` is the bus of the player, and `seat` the number of their place. */
  update(dt, t, player, sees, { buses = [], mine = null, seat = 0, jumped = false } = {}) {
    this.#look -= dt
    if (jumped) {
      this.platforms.clear()
      this.#isNew = true
    }
    if (this.#isNew || (this.#look < 0 && !this.pool.arriving)) {
      this.#look = 0.5
      this.#isNew = this.#findStops(player, sees) && this.#isNew
    }
    this.#findBuses(player, buses, mine)
    for (const platform of this.platforms.values()) {
      if (platform.isShort(dt)) this.#fill(platform, player, sees)
      platform.update(dt, t, player)
    }
    for (const [bus, cabin] of this.cabins) {
      cabin.isMine = bus === mine
      this.#visit(cabin, cabin.isMine && seat === 1 ? [1, 2] : [0, 1, 2])
      for (const { person, leaves } of cabin.update(dt)) this.#stepOut(person, cabin, leaves)
      cabin.age += dt
      bus.busy = bus.open && cabin.age < PATIENCE && (cabin.expected.size > 0 || cabin.isEmptying || cabin.isBoarding)
    }
    this.people = [...this.platforms.values()].flatMap((p) => [...p.people])
    for (const [bus, cabin] of this.cabins) {
      const hidden = Math.hypot(bus.place.x - player.x, bus.place.z - player.z) > DETAIL && !cabin.isMine
      for (const p of cabin.people) {
        p.hidden = hidden && p.inside
        p.light = p.inside ? (cabin.isMine ? 'calm' : 'bright') : null
        this.people.push(p)
      }
    }
  }

  /** Adds one stop at a time, because the choice of people takes time. Returns whether there was one to add. */
  #findStops(player, sees) {
    const away = ({ x, z }) => Math.hypot(x - player.x, z - player.z)
    for (const [id, platform] of this.platforms) if (away(platform) > GONE) this.platforms.delete(id)
    for (const stop of this.stops()) {
      const [x, z] = stop.slots[0]
      if (this.platforms.has(stop.id) || away({ x, z }) > NEAR) continue
      const platform = new Platform(stop, this)
      this.platforms.set(stop.id, platform)
      for (let i = 0; i < platform.want; i++) this.#appear(platform, player, sees, this.#isNew)
      return true
    }
    return false
  }

  /** Adds a person where the player does not see it. */
  #appear(platform, player, sees, isNew) {
    const slot = this.random.pick(platform.free)
    const [x, z] = slot
    const away = Math.hypot(x - player.x, z - player.z)
    if (!isNew && (away < CLOSE || (away < VISIBLE && sees(x, this.walk(x, z, -1e3), z)))) return
    if (away < 1.5) return
    return platform.put(this.cast.choose({ x, z }), slot, this.#facing(platform, slot))
  }

  /** Most people look at the street, and some look where the bus comes from. */
  #facing({ ahead }, slot) {
    return ahead + (Math.round(slot[0] * 10) % 3 ? Math.PI / 2 : Math.PI * 0.85)
  }

  #fill(platform, player, sees) {
    const { people } = this.pool
    const person = platform.passing(people)
    if (person) {
      this.pool.people = people.filter((p) => p !== person)
      const slot = this.random.pick(platform.free)
      platform.take(person, slot, this.#facing(platform, slot))
      platform.came()
    } else if (this.#appear(platform, player, sees)) platform.came()
  }

  #findBuses(player, buses, mine) {
    const known = new Set(buses)
    const away = ({ place }) => Math.hypot(place.x - player.x, place.z - player.z)
    for (const bus of this.cabins.keys()) if (!known.has(bus) || !bus.pose || (bus !== mine && away(bus) > LEFT)) {
      bus.busy = false
      this.cabins.delete(bus)
    }
    for (const bus of buses) {
      if (!bus.pose || this.cabins.has(bus) || (bus !== mine && away(bus) > BOARD)) continue
      const cabin = new Cabin(bus, this.walk)
      this.cabins.set(bus, cabin)
      // Buses fill up after the first stops and get empty before the last ones.
      const share = Math.min(1, bus.next / 4, (bus.last - bus.next + 0.6) / 4)
      const count = Math.round(this.random.range(5, 15) * share)
      for (let i = 0; i < count && cabin.free.length; i++) {
        const seat = this.random.pick(quietest(cabin.free, cabin.taken))
        const [x, z] = beside(bus.place, seat.x, seat.z)
        const who = this.cast.choose({ x, z }, { carries: false })
        cabin.seat({ ...who, motion: createMotion(who.acts.sit, this.random() * 5) }, seat)
      }
      return
    }
  }

  /** Once at every stop: some people get up, and some of those who wait go to the doors. */
  #visit(cabin, doors) {
    const { bus } = cabin
    if (!bus.open || cabin.visit === bus.next) return
    Object.assign(cabin, { visit: bus.next, age: 0, expected: new Set() })
    const platform = this.platforms.get(bus.trip.ids[bus.next])
    const [x, z] = beside(bus.place, BESIDE, DOORS[0])
    // At a few stops the map has the sign on the other side of the lane, where the bus has no doors.
    const isAtDoors = ([px, pz]) => insideOf(bus.place, px, pz)[0] > BUS.width / 2 + 0.2
    const isNear = platform && Math.hypot(platform.x - x, platform.z - z) < TO_DOOR && isAtDoors(platform.out)
    const open = isNear && platform.join(this.pool.strollers.network) ? doors.filter((d) => platform.out[2] & (1 << d)) : []
    cabin.reach(open)
    if (!isNear) return
    const isLast = bus.next === bus.last
    if (open.length) {
      const leavers = isLast ? 99 : Math.floor(this.random() * (OFF + 1))
      for (let i = 0; i < leavers && cabin.able.length; i++) cabin.leave(this.random.pick(cabin.able), open, i * DELAY)
    }
    if (isLast) return
    const queues = DOORS.map(() => 0)
    const reserved = new Set()
    for (const person of platform.waiting.filter(({ stand }) => isAtDoors(stand.slot)).slice(0, Math.floor(this.random() * (ON + 1)) + 1)) {
      const seats = cabin.free.filter((s) => !reserved.has(s) && !reserved.has(s.inner) && ![...reserved].some((r) => r.inner === s))
      const allowed = doors.filter((d) => person.stand.slot[2] & (1 << d))
      if (!seats.length || !allowed.length) continue
      const seat = this.random.pick(quietest(seats, new Set([...cabin.taken, ...reserved])))
      reserved.add(seat)
      this.#queue(person, platform, cabin, seat, nearestDoor(insideOf(bus.place, person.x, person.z)[1], allowed), queues)
    }
  }

  /** A person goes to the side of a door, waits for those who get off, and goes in. */
  #queue(person, platform, cabin, seat, door, queues) {
    const { bus } = cabin
    const { visit } = cabin
    const at = (right, back) => {
      const [x, z] = beside(bus.place, right, back)
      return { x, z }
    }
    // A post or a bin can stand beside a door, so the person waits on the straight way between their place and the door.
    const goal = at(BESIDE, DOORS[door])
    const away = Math.hypot(person.x - goal.x, person.z - goal.z)
    const share = Math.min(1, (ASIDE + QUEUE * queues[door]++) / (away || 1))
    const side = { x: goal.x + (person.x - goal.x) * share, z: goal.z + (person.z - goal.z) * share }
    cabin.expected.add(person)
    const giveUp = () => {
      cabin.expected.delete(person)
      platform.send(person, { x: person.stand.slot[0], z: person.stand.slot[1] }, null)
    }
    const isGone = () => !this.cabins.has(bus) || cabin.visit !== visit || !bus.standing || cabin.closes
    platform.send(person, side, () => {
      if (isGone()) return giveUp()
      if (!cabin.isOpen(door)) return
      cabin.gates[door] = 1
      platform.send(person, goal, () => {
        if (isGone()) return giveUp()
        platform.people.delete(person)
        cabin.expected.delete(person)
        person.stand = null
        cabin.enter(person, seat, door)
      })
    })
  }

  /** Somebody who got off goes to the nearest path. Somebody who did not get in goes back to a free place. */
  #stepOut(person, cabin, leaves) {
    Object.assign(person, { inside: false, hidden: false, light: null })
    const platform = this.platforms.get(cabin.bus.trip.ids[cabin.visit])
    if (platform && !leaves && platform.free.length) {
      const [slot] = platform.free
      return platform.take(person, slot, this.#facing(platform, slot))
    }
    const to = platform?.join(this.pool.strollers.network)
    if (!to) return
    const [x, z] = platform.out
    person.stand = { slot: null }
    platform.people.add(person)
    platform.send(person, { x, z }, () => {
      platform.people.delete(person)
      person.stand = null
      this.pool.strollers.adopt(person, to.edge, to.s, to.side || (this.random() < 0.5 ? 1 : -1))
      this.pool.people.push(person)
    })
  }
}
