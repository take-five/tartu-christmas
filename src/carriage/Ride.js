import { beside } from '../bus/place.js'
import { distanceTo } from '../vehicles/outline.js'
import { EYES } from './model/coach.js'
import { SIZE } from './size.js'

export const PRICE = 10
/** The player can get on from this far, in metres. */
const REACH = 3.2
/** Places beside the carriage where the player gets off, `back` from its middle and `away` from its side, in metres. */
const BACK = [0.1, -0.7, 0.9, 1.7, -1.6, 2.6]
const AWAY = [0.7, 1, 1.5, 2.1]
/** Free room between the player and people, and between the player and vehicles. */
const [PERSON, VEHICLE] = [0.7, 1]
/** Seconds that a line stays on the screen, and that the player keeps the seat at the end of the round. */
const [LINE, END] = [5, 2]

/** What the player can do with the carriage. It has no drawing and no page, so tests can ride. */
export class Ride {
  isOn = false
  /** True after the player asked to get off. */
  leaves = false
  line = ''
  #until = 0
  #ends = 0

  /** `around()` gives { people, vehicles }, whom the player must not meet when they get off. */
  constructor(carriage, walker, around = () => ({})) {
    Object.assign(this, { carriage, walker, around })
  }

  /** The offer for src/interactions, or nothing while the carriage is away. */
  get offers() {
    if (this.isOn || !this.carriage.isAtStand) return []
    const spots = [-1, 1].map((side) => beside(this.carriage.place, (side * SIZE.width) / 2, 0.1))
    return spots.map(([x, z]) => ({ x, z, reach: REACH, text: `ride through the old town in the carriage, ${PRICE} €`, act: () => this.getOn() }))
  }

  getOn() {
    const { carriage, walker } = this
    if (this.isOn || !carriage.isAtStand) return false
    Object.assign(this, { isOn: true, leaves: false })
    this.#ends = 0
    const { dx, dz } = carriage.place
    walker.sit(EYES, Math.atan2(-dx, -dz), carriage)
    carriage.start()
    this.#say(`You pay ${PRICE} €. The ride takes about 5 minutes`)
    return true
  }

  /** The key for getting off. The driver stops first. A second press takes it back. */
  getOff() {
    if (!this.isOn) return false
    const { carriage } = this
    this.leaves = !this.leaves
    if (this.leaves) carriage.hold()
    else carriage.start()
    this.#say('')
    return true
  }

  /** The player rises into the air from the seat. */
  flyOff() {
    const { walker } = this
    walker.floor = this.carriage.pose.y
    Object.assign(walker, { seat: null, carrier: null, free: true })
    this.#end()
  }

  /** Call in each frame after the carriage and before the player moves. */
  update(dt) {
    if (!this.isOn) return
    const { carriage, walker } = this
    this.#until -= dt
    if (this.#until <= 0) this.line = ''
    // The menu of places and a bus take the player out of the seat.
    if (!walker.seat || walker.carrier !== carriage) return this.#end()
    if (carriage.mode === 'waits' && carriage.wait > END * 4) this.#ends += dt
    if (!(this.leaves && carriage.v === 0) && this.#ends < END) return
    const place = this.exit()
    if (place) {
      const { dx, dz } = carriage.place
      walker.stand({ x: place[0], z: place[1], yaw: Math.atan2(-dx, -dz) })
      return this.#end()
    }
    if (!this.leaves) return
    this.leaves = false
    carriage.start()
    this.#say('There is no room to get off here')
  }

  /** The words on the screen during a ride. */
  get text() {
    if (!this.isOn) return ''
    if (this.leaves) return 'The driver stops for you'
    return this.line || 'E: get off'
  }

  #say(line) {
    this.line = line
    this.#until = LINE
  }

  #end() {
    Object.assign(this, { isOn: false, leaves: false, line: '' })
    // The carriage goes on without the player.
    if (this.carriage.mode === 'holds') this.carriage.start()
  }

  /** Free ground beside the carriage, first on the right side, where the houses are, or null. */
  exit() {
    const { carriage, walker } = this
    const { terrain } = walker.world.city
    const { people = [], vehicles = [] } = this.around()
    const isFree = (x, z) => {
      walker.floor = terrain.walk(x, z, carriage.pose.y + 0.4)
      const [px, pz] = walker.pushed(x, z)
      return Math.hypot(px - x, pz - z) < 1e-6 && walker.isGround(x, z) && walker.isInArea(x, z) && Math.abs(walker.floor - carriage.pose.y) < 0.6
        && carriage.outlines.every((ring) => distanceTo(ring, x, z) > 0.4)
        && people.every((p) => Math.hypot(p.x - x, p.z - z) > PERSON)
        && vehicles.every((v) => [0, 1, 2, 3].every((t) => {
          const [vx, vz] = v.pointAt?.(v.v * t) ?? [v.place.x, v.place.z]
          return Math.hypot(vx - x, vz - z) > v.size.width / 2 + VEHICLE
        }))
    }
    for (const away of AWAY) for (const side of [1, -1]) for (const back of BACK) {
      const [x, z] = beside(carriage.place, side * (SIZE.width / 2 + away), back)
      if (isFree(x, z)) return [x, z]
    }
    return null
  }
}
