import { inside } from '../geo/polygon.js'
import { locate, place } from './layout.js'

/** The square in (u, v): from the town hall to the river. */
const [U0, U1, V] = [-45, 124, 26]
/** Fog leaves 6% of the market at the first distance, and people are 7 pixels high at the second. */
const [MARKET, PEOPLE] = [320, 160]
/** Above this height a viewer can look over the houses. The lowest of them stand 3 m below height 0. */
const ROOFS = 9
const STEP = 3
const PER_FRAME = 4

const SPOTS = [-12, 0, 12].flatMap((v) => Array.from({ length: 11 }, (_, i) => place(-35 + i * 15, v)))

/**
 * Tells whether the market and its visitors can be seen, because they take a third of
 * the draw calls. Each call tests a few spots of the square, so a full round takes nine frames.
 */
export class Sight {
  people = true
  market = true
  next = 0
  blocked = 0

  constructor(buildingLookup) {
    this.buildingLookup = buildingLookup
  }

  /** True when houses stand between the viewer and every spot. */
  get isHidden() {
    return this.blocked >= SPOTS.length
  }

  update({ x, y, z }) {
    const [u, v] = locate(x, z)
    const away = Math.hypot(Math.max(U0 - u, 0, u - U1), Math.max(Math.abs(v) - V, 0))
    this.market = away < MARKET
    if (away === 0 || away > PEOPLE || y > ROOFS) {
      this.people = away <= PEOPLE
      this.blocked = 0
      return
    }
    for (let k = 0; k < PER_FRAME; k++) {
      // Seven is coprime with the number of spots, so neighbours in time are far apart in place.
      this.next = (this.next + 7) % SPOTS.length
      this.blocked = this.open(x, z, ...SPOTS[this.next]) ? 0 : this.blocked + 1
      if (!this.blocked) this.people = true
    }
    if (this.isHidden) this.people = false
  }

  open(x, z, tx, tz) {
    const steps = Math.ceil(Math.hypot(tx - x, tz - z) / STEP)
    for (let i = 1; i < steps; i++) {
      const [px, pz] = [x + ((tx - x) * i) / steps, z + ((tz - z) * i) / steps]
      if (this.buildingLookup.at(px, pz).some((b) => inside(b.ring, px, pz))) return false
    }
    return true
  }
}
