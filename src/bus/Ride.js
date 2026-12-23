import { beside, insideOf, placeAt } from './place.js'
import { SEATS } from './seats.js'
import { BUS, DOORS, DOOR_AHEAD, FRONT, REAR } from './size.js'

/** The player can get on from this far beside the right side of a bus, in metres. */
const REACH = 4.5
/** Doors stay open for a player this near, but not longer than this many seconds. */
const [NEAR, PATIENCE] = [14, 25]
/** Places beside the bus where the player can get off: the doors first, then farther along the bus. */
const ALONG = [...DOORS, -2.5, 2.5, -6.5, 7.5, -9, 10]
const AWAY = [1.5, 1, 2.2, 3, 4, 5.5, 7]
/** The player comes to a stop this many seconds before the bus. */
const [SOON, LEAD] = [[20, 110], 45]
/** After the last stop the player has this many seconds before the bus is empty. */
const END = 60

/** What the player can do with a bus. It has no drawing and no page, so tests can ride. */
export class Ride {
  bus = null
  seat = 0
  held = null
  waited = 0

  constructor(fleet, walker) {
    Object.assign(this, { fleet, walker })
  }

  /** The bus with open doors beside the player, or null. */
  get near() {
    if (this.bus || this.walker.free || this.walker.seat) return null
    const found = this.fleet.buses.filter((bus) => bus.open && bus.next < bus.last).map((bus) => [this.#distance(bus), bus]).filter(([d]) => d < REACH)
    return found.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null
  }

  #distance({ place }) {
    const [right, back] = insideOf(place, this.walker.x, this.walker.z)
    if (right < 0) return Infinity
    return Math.hypot(right - BUS.width / 2, Math.max(0, FRONT - back, back - REAR))
  }

  /** The key or the button: gets on or off. Returns whether something happened. */
  use() {
    return this.bus ? this.getOff() : this.getOn(this.near)
  }

  getOn(bus) {
    if (!bus) return false
    this.bus = bus
    bus.board()
    this.seat = 0
    this.over = 0
    this.#sit()
    return true
  }

  /** Between two stops the doors are closed, and the player stays. */
  getOff() {
    if (!this.bus?.open) return false
    this.#stepOut()
    return true
  }

  #stepOut() {
    const { dx, dz } = this.bus.place
    const [x, z] = this.exit()
    this.walker.stand({ x, z, yaw: Math.atan2(-dx, -dz) })
    this.end()
  }

  /**
   * A stop where a bus of a line comes soon: { trip, shift, i }, and the clock to start from when no bus is near one.
   * The first stops of the line are best, because the ride is longer.
   */
  find(line, to) {
    const { buses, clock, timetable } = this.fleet
    const now = buses.filter(({ trip }) => trip.line === line && trip.to === to).flatMap((bus) => {
      const i = [bus.next, bus.next + 1].find((k) => k <= bus.last / 2 && bus.arrival(k, clock) - clock > SOON[0])
      return i === undefined || bus.arrival(i, clock) - clock > SOON[1] ? [] : [{ trip: bus.trip, shift: bus.shift, i }]
    })
    if (now.length) return now.sort((a, b) => a.i - b.i)[0]
    const { trip, shift, i, time } = timetable.nextAt(line, to, 1, clock + LEAD)
    return { trip, shift, i, clock: time - LEAD }
  }

  /** Where the player waits for the bus of `find`: { x, z, yaw }. The player looks at the bus that comes. */
  waitingPlace({ trip, i }) {
    const track = this.fleet.trackOf(trip.pattern)
    const place = placeAt(track, track.stops[i] - DOOR_AHEAD)
    const [x, z] = this.exit({ place })
    const [ax, az] = beside(place, -1, 28)
    return { x, z, yaw: Math.atan2(x - ax, z - az) }
  }

  /** Ends the ride without a place, for a jump to somewhere else. */
  end() {
    this.bus = null
  }

  /** Open ground beside a bus, or beside the place where one will stand. */
  exit(bus = this.bus) {
    const { walker } = this
    const { terrain } = walker.world.city
    for (const away of AWAY) for (const back of ALONG) {
      const [x, z] = beside(bus.place, BUS.width / 2 + away, back)
      walker.floor = terrain.walk(x, z, bus.pose?.y ?? 1e3)
      const [px, pz] = walker.pushed(x, z)
      if (px === x && pz === z && walker.isGround(x, z) && walker.isInArea(x, z) && !this.#isTaken(x, z)) return [x, z]
    }
    return beside(bus.place, BUS.width / 2 + AWAY[0], DOORS[0])
  }

  #isTaken(x, z) {
    return this.fleet.buses.some(({ place }) => {
      const [right, back] = insideOf(place, x, z)
      return Math.abs(right) < BUS.width / 2 + 0.5 && back > FRONT - 0.5 && back < REAR + 0.5
    })
  }

  changeSeat(by = 1) {
    if (!this.bus) return
    this.seat = (this.seat + by + SEATS.length) % SEATS.length
    this.#sit()
  }

  #sit() {
    const { dx, dz } = this.bus.place
    this.walker.sit(SEATS[this.seat], Math.atan2(-dx, -dz) + SEATS[this.seat].yaw, this.bus)
  }

  /** Call before the fleet moves. Returns what the fleet must know about the player. */
  before(dt) {
    const { walker, bus } = this
    if (bus) return { keep: bus }
    if (walker.free && walker.y - walker.floor > 5) return {}
    // A bus waits for a player who comes to its door, but not for one who only stands there.
    const waits = this.fleet.buses.find((b) => b.standing && b.doors > 0 && b.next < b.last && this.#distance(b) < NEAR)
    if (waits !== this.held) this.waited = 0
    this.held = waits
    this.waited += dt
    return { held: this.waited < PATIENCE ? waits : null, obstacles: [{ x: walker.x, z: walker.z, r: 0.4 }] }
  }

  /** Call after the fleet moved. At the end of a line the player has to get off. */
  after(dt) {
    if (this.bus?.done && (this.over += dt) > END) this.#stepOut()
  }

  /** Whole seconds until the bus closes its doors, or null on the way and at the last stop. */
  get leavesIn() {
    const { bus, fleet } = this
    return bus?.standing && bus.next < bus.last ? Math.ceil(bus.waitsFor(fleet.clock)) : null
  }

  /** The names on the display: { stop, next, end }. `stop` is set while the bus stands. */
  get news() {
    const { bus } = this
    const name = (i) => this.fleet.timetable.names[bus.trip.ids[i]]
    return bus && { stop: bus.standing ? name(bus.next) : null, next: name(Math.min(bus.last, bus.standing ? bus.next + 1 : bus.next)), end: bus.next === bus.last || (bus.standing && bus.next + 1 === bus.last) }
  }
}
