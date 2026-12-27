import { BLADE } from '../../people/gear/skates.js'
import { act, createFigure, face } from './figures.js'

/** The grown otter and the young one, see felt/figures/casting.js. */
const WHO = [{ ids: ['m8'], late: 0 }, { ids: ['c5'], late: 0.9 }, { ids: ['c5'], late: 1.7 }]
/** The middle of their figure of eight beside Kaarsild, its half lengths along and across the river, and the direction of the river [x, z]. */
export const ICE = { middle: [200.5, -58], along: 13, across: 6.5, way: [0.418, 0.908] }
const SPEED = 2.6
/** They are there for a player this close, in metres. */
const SIGHT = 130

/** The place [x, z] on the figure of eight at an angle. */
export function onEight(a) {
  const { middle, along, across, way } = ICE
  const [p, q] = [Math.sin(a) * along, Math.sin(2 * a) * across]
  return [middle[0] + way[0] * p - way[1] * q, middle[1] + way[1] * p + way[0] * q]
}

/** A family of otters that skates on the river when it wakes. */
export class Otters {
  people = []
  bodies = []
  #angle = 0.4

  constructor({ city, people }, wake) {
    Object.assign(this, { level: city.terrain.level, everybody: people, wake })
  }

  update(dt, player) {
    const cast = this.everybody()?.cast
    const [x, z] = ICE.middle
    if (!cast || Math.hypot(player.x - x, player.z - z) > SIGHT) return void (this.people = [])
    this.family ??= WHO.map(({ ids, late }, i) => {
      const [px, pz] = onEight(this.#angle - late * 0.2)
      return createFigure(cast, { x: px, z: pz, y: this.level + 0.05, skates: i * 2 }, { ids, late, lift: BLADE })
    })
    this.people = this.family
    if (!this.wake.isAwake(x, z)) return
    // The way is longer where the eight is wide, so the angle follows the metres.
    const step = Math.hypot(...onEight(this.#angle + 0.01).map((c, k) => c - onEight(this.#angle)[k])) / 0.01
    this.#angle += (SPEED * dt) / step
    for (const otter of this.people) {
      const a = this.#angle - otter.late * 0.2
      const [[px, pz], [qx, qz]] = [onEight(a), onEight(a + 0.02)]
      Object.assign(otter, { x: px, z: pz, speed: SPEED, roll: Math.sin(a) * Math.cos(a) > 0 ? 0.1 : -0.1 })
      face(otter, Math.atan2(qx - px, qz - pz), dt)
      act(otter, Math.sin(a * 3 + otter.late) > 0.6 ? 'glide' : 'skate', dt)
    }
  }
}
