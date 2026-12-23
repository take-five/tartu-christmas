import { GATE, LENGTH, placeAt, pointAt } from './route.js'
import { TRACTOR } from './size.js'

/** Walking pace, in m/s, and how fast the tractor becomes faster and slower, in m/s². */
const [PACE, GAIN, BRAKE] = [1.25, 0.45, 1.6]
/** The driver sees people up to this far before the brush, and stops with this much room, in metres. */
const [LOOK, ROOM] = [3.6, 0.9]
/** Somebody this near to the middle of the way is in the way. */
const HALF = TRACTOR.width / 2 + 0.45
/** Seconds without the tractor between two rounds. */
const AWAY = [150, 330]

/** The work of the tractor: rounds on Küüni with long breaks. `isHidden(place)` tells whether the player can't see a place. */
export class Round {
  speed = 0
  /** Metres since the tractor came. */
  driven = 0

  constructor(random) {
    this.random = random
    this.isAway = random() < 0.4
    this.s = random() * LENGTH
    this.left = random.range(20, 120)
  }

  get place() {
    return placeAt(this.s, TRACTOR.axle)
  }

  /** `others` are people as { x, z }. */
  update(dt, others, isHidden) {
    if (this.isAway) {
      this.left -= dt
      if (this.left > 0 || !isHidden(pointAt(GATE))) return
      Object.assign(this, { isAway: false, s: GATE, speed: 0, driven: 0 })
      return
    }
    const goal = PACE * Math.min(1, Math.max(0, (this.#gap(others) - ROOM) / (LOOK - ROOM)) * 1.4)
    this.speed += Math.max(-BRAKE * dt, Math.min(GAIN * dt, goal - this.speed))
    const before = this.s
    this.s += this.speed * dt
    this.driven += this.speed * dt
    const isAtGate = before < GATE && this.s >= GATE
    if (this.s >= LENGTH) this.s -= LENGTH
    // While the player watches, the tractor drives another round.
    if (isAtGate && this.driven > LENGTH / 3 && isHidden(this.place)) Object.assign(this, { isAway: true, speed: 0, left: this.random.range(...AWAY) })
  }

  /** Free way before the brush, in metres. */
  #gap(others) {
    const { x, z } = this.place
    const near = others.filter((p) => Math.hypot(p.x - x, p.z - z) < TRACTOR.front + LOOK + HALF)
    if (!near.length) return LOOK
    for (let ahead = 0; ahead < LOOK; ahead += 0.3) {
      const way = pointAt(this.s + TRACTOR.front + ahead)
      if (near.some((p) => Math.hypot(p.x - way.x, p.z - way.z) < HALF)) return ahead
    }
    return LOOK
  }
}
