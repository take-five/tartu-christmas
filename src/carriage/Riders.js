import { axesOf, within } from '../bus/pose.js'
import { beside } from '../bus/place.js'
import { advance, createMotion, play } from '../people/playback.js'
import { nearestOn } from '../scenes/planRoute.js'
import { BENCH, BOX } from './model/coach.js'
import { SIZE } from './size.js'

/** An older man in a long dark coat, with a red scarf and a felt hat. */
const DRIVER = { id: 'm9', size: 1, look: { coat: '#66553f', scarf: '#a3262a', trousers: '#403c38', shoes: '#2c221c', hair: '#6b665f', hat: '#2b2d33', bag: '#1f2126', noHat: true, carried: null } }
/** Seconds of the step from the bench to the ground, and between two people. */
const [STEP, GAP] = [1.3, 1.6]
/** Passengers come and go only where the player does not see it, or this far away, in metres. */
const NEAR = 60
const soft = (t) => t * t * (3 - 2 * t)

/** The driver, and other passengers when the player does not ride. They are people for PeopleRenderer. */
export class Riders {
  passengers = []
  driver = null
  #leaving = []

  /** `characters` are the loaded people by their id, `cast` chooses passengers, and `strollers` gives them a way when they get off. */
  constructor({ carriage, characters, cast, pool, walk }) {
    Object.assign(this, { carriage, cast, pool, walk })
    const character = characters.get(DRIVER.id)
    if (character?.levels) this.driver = { character, acts: { sit: 'reins', idle: 'reins', walk: 'walk_a' }, look: DRIVER.look, isGuest: true, scale: DRIVER.size, width: 1, motion: createMotion('reins'), inside: true, x: 0, y: 0, z: 0, heading: 0, speed: 0 }
  }

  get people() {
    return [...(this.driver ? [this.driver] : []), ...this.passengers, ...this.#leaving]
  }

  /** Whether other passengers sit in the carriage or step down. */
  get isBusy() {
    return this.passengers.length + this.#leaving.length > 0
  }

  /** Two people sit down for a round of their own. */
  board(isUnseen) {
    if (this.passengers.length || this.#leaving.length || !isUnseen) return false
    const { x, z } = this.carriage.place
    this.passengers = BENCH.x.map((side, i) => {
      const person = this.cast.choose({ x: x + side, z }, { adult: i === 0, carries: false })
      return Object.assign(person, { seat: side, isGuest: true, inside: true, motion: createMotion(person.acts.sit), x, z, y: 0, heading: 0, speed: 0 })
    })
    return true
  }

  /** The round is over. In sight of the player the passengers step down one after the other. */
  leave(isUnseen) {
    this.#leaving = isUnseen ? [] : this.passengers.map((p, i) => Object.assign(p, { t: -i * GAP - 0.8 }))
    this.passengers = []
  }

  clear() {
    this.passengers = []
    this.#leaving = []
  }

  update(dt) {
    const { carriage, driver } = this
    if (driver) this.#sit(driver, BOX, dt)
    for (const p of this.passengers) this.#sit(p, { ...BENCH, x: p.seat }, dt)
    for (const p of [...this.#leaving]) {
      p.t += dt / STEP
      if (p.t <= 0) {
        this.#sit(p, { ...BENCH, x: p.seat }, dt)
        continue
      }
      const side = Math.sign(p.seat)
      const from = this.#seat(p, { ...BENCH, x: p.seat })
      const [x, z] = beside(carriage.place, side * (SIZE.width / 2 + 0.6), 0.1)
      const y = this.walk(x, z, carriage.pose.y + 0.4)
      const share = soft(Math.min(1, p.t))
      const { dx, dz } = carriage.place
      play(p.motion, p.acts.idle)
      advance(p.motion, p.character.clips, dt, 0)
      // The way down goes over the step beside the bench.
      Object.assign(p, { x: from[0] + (x - from[0]) * share, z: from[2] + (z - from[2]) * share, y: from[1] + (y - from[1]) * share ** 1.5, heading: Math.atan2(-dz * side, dx * side) })
      if (p.t >= 1) this.#walkAway(p, y)
    }
  }

  #walkAway(p, floor) {
    this.#leaving = this.#leaving.filter((q) => q !== p)
    const { strollers } = this.pool
    const near = nearestOn(strollers.network.edges, [p.x, p.z])
    if (!near) return
    Object.assign(p, { isGuest: false, inside: false, floor })
    strollers.adopt(p, near.edge, near.s, p.seat < 0 ? 1 : -1)
    this.pool.people.push(p)
  }

  #seat({ character, acts, scale }, { x, y, z }) {
    const { place, pose } = this.carriage
    return within(axesOf(place, pose), { x, y: y - (character.clips[acts.sit].seat_height ?? 0.5) * scale, z })
  }

  #sit(person, seat, dt) {
    const { dx, dz } = this.carriage.place
    ;[person.x, person.y, person.z] = this.#seat(person, seat)
    person.floor = person.y
    person.heading = Math.atan2(dx, dz)
    advance(person.motion, person.character.clips, dt, 0)
  }

  isUnseen(player, sees) {
    const { x, z } = this.carriage.place
    return Math.hypot(player.x - x, player.z - z) > NEAR || !sees(x, this.carriage.pose.y, z)
  }
}
